import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate, useParams} from "react-router";
import {usePuterStore} from "~/lib/puter";
import {parseFeedbackPayload} from "~/lib/utils";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/details";

export const meta = () => ([
    {title: 'Resumo | Review'},
    {name: 'description', content: 'Detailed overview of your resume'},
]);

const Resume = () => {
    const {auth, isLoading, fs, kv} = usePuterStore();
    const [imageUrl, setImageUrl] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [jobTitle, setJobTitle] = useState('');
    const [feedBack, setFeedBack] = useState<Feedback | null>(null);
    const [isFetching, setIsFetching] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const navigate = useNavigate();
    const {id} = useParams();
    const {state} = useLocation();

    useEffect(() => {
        if (!isLoading && !auth.isAuthenticated) {
            navigate(`/auth?next=/resume/${id}`);
        }
    }, [isLoading, auth.isAuthenticated, id, navigate]);

    useEffect(() => {
        if (isLoading || !auth.isAuthenticated || !id) return;

        let cancelled = false;
        let createdResumeUrl = '';
        let createdImageUrl = '';

        const loadResume = async () => {
            setIsFetching(true);
            setLoadError(null);
            setFeedBack(null);

            try {
                const rawResume = await kv.get(`resume:${id}`);
                if (cancelled) return;

                if (!rawResume) {
                    setLoadError("We couldn't find this resume review. It may have been deleted or not finished saving.");
                    return;
                }

                const data = JSON.parse(rawResume);
                if (data.jobTitle) {
                    setJobTitle(data.jobTitle);
                }

                // Load PDF & preview image in parallel (non-fatal if one fails)
                const [resumeBlob, imageBlob] = await Promise.all([
                    data.resumePath ? fs.read(data.resumePath).catch(() => undefined) : Promise.resolve(undefined),
                    data.imagePath ? fs.read(data.imagePath).catch(() => undefined) : Promise.resolve(undefined),
                ]);

                if (cancelled) return;

                if (resumeBlob) {
                    const pdfBlob = new Blob([resumeBlob], {type: 'application/pdf'});
                    createdResumeUrl = URL.createObjectURL(pdfBlob);
                    setResumeUrl(createdResumeUrl);
                }

                if (imageBlob) {
                    createdImageUrl = URL.createObjectURL(imageBlob);
                    setImageUrl(createdImageUrl);
                }

                const parsedFeedback = parseFeedbackPayload(data.feedback);
                if (!parsedFeedback) {
                    setLoadError("This resume does not have completed AI feedback yet. Please re-upload and analyze it again.");
                    return;
                }

                setFeedBack(parsedFeedback);
            } catch (err) {
                console.error("Unexpected error while loading resume:", err);
                if (!cancelled) {
                    setLoadError("Something went wrong while loading this resume review.");
                }
            } finally {
                if (!cancelled) {
                    setIsFetching(false);
                }
            }
        };

        loadResume();

        return () => {
            cancelled = true;
            if (createdResumeUrl) URL.revokeObjectURL(createdResumeUrl);
            if (createdImageUrl) URL.revokeObjectURL(createdImageUrl);
        };
    }, [id, isLoading, auth.isAuthenticated, kv, fs]);

    const displayTitle = jobTitle || state?.secret || "Resume";

    return (
        <main className="!pt-0">
            <nav className="resume-nav">
                <div className="flex items-center justify-center gap-3">
                    <Link className="back-button" to="/">
                        <img src="/icons/back.svg" alt="back-button" className="size-2.5"/>
                        <span className="text-gray-800 text-sm font-semibold md:text-left text-right">
                            Back To Homepage
                        </span>
                    </Link>
                    <div className="flex items-center justify-center">
                        <p className="text-[#475467] md:text-[16px] text-sm">{displayTitle}</p>
                        <img src="/icons/chevron-right.svg" alt="chevron-right" className="size-[20px]"/>
                        <p className="font-[500]">Resume Review</p>
                    </div>
                </div>
            </nav>

            {loadError ? (
                <section className="main-section">
                    <div className="bg-white border border-indigo-100 rounded-2xl shadow-sm p-8 max-w-lg w-full text-center space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900">Resume Review Unavailable</h2>
                        <p className="text-dark-200 text-sm sm:text-base">{loadError}</p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                            <Link to="/" className="back-button justify-center px-5 py-2.5 text-sm font-semibold text-gray-800">
                                Back to Dashboard
                            </Link>
                            <Link to="/upload" className="primary-button w-fit px-6 py-2.5 text-sm font-semibold">
                                Upload New Resume
                            </Link>
                        </div>
                    </div>
                </section>
            ) : (
                <div className="flex flex-row w-full max-lg:flex-col-reverse">
                    <section
                        className="feedback-section bg-[url('/images/bg-small.svg')] bg-cover h-screen sticky top-0 self-start flex flex-col gap-4 items-center justify-center"
                    >
                        {imageUrl && (
                            <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[85%] max-w-xl:h-fit w-fit">
                                {resumeUrl ? (
                                    <a href={resumeUrl} target="_blank" rel="noreferrer noopener">
                                        <img src={imageUrl} alt="resume" className="size-full object-contain rounded-2xl"/>
                                    </a>
                                ) : (
                                    <img src={imageUrl} alt="resume" className="size-full object-contain rounded-2xl"/>
                                )}
                            </div>
                        )}
                        {resumeUrl && (
                            <a
                                href={resumeUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="primary-button w-fit px-6 py-2.5 text-sm font-semibold"
                            >
                                Open PDF
                            </a>
                        )}
                    </section>

                    <section className="feedback-section">
                        <h2 className="text-4xl text-black font-bold">Resume Review</h2>
                        {!isFetching && feedBack ? (
                            <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                                <Summary feedback={feedBack}/>
                                <ATS
                                    score={feedBack.ATS?.score || 0}
                                    suggestions={feedBack.ATS?.tips || []}
                                />
                                <Details feedback={feedBack}/>
                            </div>
                        ) : (
                            <img src="/images/resume-scan-2.gif" alt="Scanning" className="w-full"/>
                        )}
                    </section>
                </div>
            )}
        </main>
    );
};

export default Resume;
