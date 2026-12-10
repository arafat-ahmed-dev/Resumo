import React, {useEffect, useState} from 'react';
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import {usePuterStore} from "~/lib/puter";
import {useNavigate} from "react-router";
import {convertPdfToImage, extractPdfText} from "~/lib/pdfToImage";
import {prepareInstructions} from "../../constants";
import {generateUUID, parseFeedbackPayload} from "~/lib/utils";

interface HandleAnalyzeProps {
    companyName: string;
    jobTitle: string;
    jobDescription: string;
    file: File;
}

const ANALYSIS_TIMEOUT_MS = 90000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(message)), ms);
        promise
            .then((val) => {
                clearTimeout(timer);
                resolve(val);
            })
            .catch((err) => {
                clearTimeout(timer);
                reject(err);
            });
    });
}

const Upload = () => {
    const {auth, isLoading, fs, ai, kv} = usePuterStore();
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [cleanupPaths, setCleanupPaths] = useState<string[]>([]);
    const [isCleaningUp, setIsCleaningUp] = useState(false);

    useEffect(() => {
        if (!isLoading && !auth.isAuthenticated) {
            navigate('/auth?next=/upload');
        }
    }, [isLoading, auth.isAuthenticated, navigate]);

    const handleFileSelect = (selectedFile: File | null) => {
        setFile(selectedFile);
        if (selectedFile) setErrorMessage("");
    };

    const handleRetryCleanup = async () => {
        setIsCleaningUp(true);
        const results = await Promise.allSettled(cleanupPaths.map((path) => fs.delete(path)));
        const failedPaths = results.flatMap((result, index) =>
            result.status === "fulfilled" && result.value === true ? [] : [cleanupPaths[index]]
        );
        setCleanupPaths(failedPaths);
        setIsCleaningUp(false);
    };

    const handleAnalyze = async ({companyName, jobTitle, jobDescription, file}: HandleAnalyzeProps) => {
        setIsProcessing(true);
        setErrorMessage("");
        let uploadedPdfPath: string | null = null;
        let uploadedImagePath: string | null = null;
        let pdfUploadPromise: Promise<FSItem | undefined> | null = null;
        let imageConversionPromise: Promise<Awaited<ReturnType<typeof convertPdfToImage>>> | null = null;
        let previewObjectUrl = "";

        try {
            setStatusText("Uploading resume and generating preview...");
            pdfUploadPromise = fs.upload([file]).then((res) => {
                if (res?.path) uploadedPdfPath = res.path;
                return res;
            });
            imageConversionPromise = convertPdfToImage(file).then((result) => {
                previewObjectUrl = result.imageUrl;
                return result;
            });
            const [uploadedFile, imageResult, resumeText] = await Promise.all([
                pdfUploadPromise,
                imageConversionPromise,
                extractPdfText(file),
            ]);

            if (!uploadedFile) {
                throw new Error("Failed to upload your PDF resume. Please try again.");
            }
            if (!imageResult.file) {
                throw new Error(imageResult.error || "Failed to convert your PDF to a preview image.");
            }

            if (previewObjectUrl) {
                URL.revokeObjectURL(previewObjectUrl);
                previewObjectUrl = "";
            }

            setStatusText("Saving preview image...");
            const uploadedImage = await fs.upload([imageResult.file]);
            if (uploadedImage?.path) uploadedImagePath = uploadedImage.path;
            if (!uploadedImage) {
                throw new Error("Failed to upload resume preview image.");
            }

            setStatusText("Analyzing resume with AI...");
            const feedbackResponse = await withTimeout(
                ai.feedback(
                    uploadedFile.path,
                    prepareInstructions({jobTitle, jobDescription}),
                    resumeText
                ),
                ANALYSIS_TIMEOUT_MS,
                "AI analysis timed out after 90 seconds. Please try again."
            );

            if (!feedbackResponse) {
                throw new Error("AI did not return a response. Please try again.");
            }

            const parsedFeedback = parseFeedbackPayload(feedbackResponse.message?.content);
            if (!parsedFeedback) {
                throw new Error("AI returned an unexpected format. Please try analyzing again.");
            }

            setStatusText("Saving results...");
            const uuid = generateUUID();
            const data: Resume = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName: companyName.trim(),
                jobTitle: jobTitle.trim(),
                jobDescription: jobDescription.trim(),
                feedback: parsedFeedback,
            };

            const saved = await kv.set(`resume:${uuid}`, JSON.stringify(data));
            if (saved === false) {
                throw new Error("Failed to save your analysis results.");
            }

            setStatusText("Analysis complete! Redirecting...");
            navigate(`/resume/${uuid}`, {state: {secret: jobTitle.trim()}});
        } catch (err) {
            await Promise.allSettled(
                [pdfUploadPromise, imageConversionPromise].filter(
                    (promise): promise is NonNullable<typeof promise> => promise !== null
                )
            );
            if (previewObjectUrl) {
                URL.revokeObjectURL(previewObjectUrl);
                previewObjectUrl = "";
            }
            const pathsToClean = [uploadedPdfPath, uploadedImagePath].filter(
                (p): p is string => Boolean(p)
            );
            if (pathsToClean.length > 0) {
                const cleanupResults = await Promise.allSettled(pathsToClean.map((path) => fs.delete(path)));
                const failedPaths = cleanupResults.flatMap((result, index) =>
                    result.status === "fulfilled" && result.value === true ? [] : [pathsToClean[index]]
                );
                if (failedPaths.length > 0) {
                    console.error("Failed to clean up uploaded files:", failedPaths);
                    setCleanupPaths((previous) => [...new Set([...previous, ...failedPaths])]);
                }
            }

            const rawErr = err as { error?: { message?: string }; message?: string } | null;
            const msg =
                err instanceof Error
                    ? err.message
                    : rawErr?.error?.message ||
                      rawErr?.message ||
                      "Something went wrong while analyzing your resume.";
            console.error("Resume analysis failed:", err);
            setErrorMessage(msg);
            setIsProcessing(false);
            setStatusText("");
        }
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!file) {
            setErrorMessage("Please upload a PDF resume before analyzing.");
            return;
        }
        const formData = new FormData(e.currentTarget);
        const companyName = (formData.get("company-name") as string) || "";
        const jobTitle = (formData.get("job-title") as string) || "";
        const jobDescription = (formData.get("job-description") as string) || "";

        handleAnalyze({companyName, jobTitle, jobDescription, file});
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar/>
            <section className="main-section">
                <div className="page-heading px-5 py-8">
                    <h1>Smart Feedback For Your Job</h1>
                    {isProcessing ? (
                        <div className="flex flex-col items-center gap-4 w-full">
                            <h2>{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="w-full max-w-md rounded-2xl" alt={statusText}/>
                        </div>
                    ) : (
                        <h2>Drop your Resume for an ATS score and improvement tips</h2>
                    )}

                    {(errorMessage || cleanupPaths.length > 0) && !isProcessing && (
                        <div className="w-full rounded-2xl bg-badge-red border border-rose-200 px-5 py-4 text-left text-badge-red-text text-sm font-medium">
                            <p>{errorMessage || "Some temporary uploads could not be removed."}</p>
                            {cleanupPaths.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleRetryCleanup}
                                    disabled={isCleaningUp}
                                    className="block mt-3 underline disabled:opacity-60"
                                >
                                    {isCleaningUp ? "Retrying file cleanup..." : `Retry cleanup (${cleanupPaths.length})`}
                                </button>
                            )}
                        </div>
                    )}

                    <form
                        id="upload-form"
                        onSubmit={handleSubmit}
                        className={isProcessing ? "hidden" : "flex flex-col gap-4 mt-8"}
                    >
                        <div className="form-div">
                            <label htmlFor="company-name">
                                Company Name
                            </label>
                            <input id="company-name" type="text" name="company-name"
                                   placeholder="Company Name"/>
                        </div>
                        <div className="form-div">
                            <label htmlFor="job-title">
                                Job Title
                            </label>
                            <input id="job-title" type="text" name="job-title"
                                   placeholder="Job Title"/>
                        </div>
                        <div className="form-div">
                            <label htmlFor="job-description">
                                Job Description
                            </label>
                            <textarea id="job-description" rows={5} name="job-description"
                                      placeholder="Job Description"/>
                        </div>
                        <div className="form-div">
                            <label htmlFor="uploaderr">
                                Uploader
                            </label>
                            <FileUploader onFileSelect={handleFileSelect}/>
                        </div>
                        <button type="submit" className="primary-button">Analyze Resume</button>
                    </form>
                </div>
            </section>
        </main>
    );
};

export default Upload;
