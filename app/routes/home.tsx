import type {Route} from "./+types/home";
import Navbar from "~/components/Navbar";
import ResumeCard from "~/components/ResumeCard";
import {usePuterStore} from "~/lib/puter";
import {Link, useNavigate} from "react-router";
import React, {useCallback, useEffect, useRef, useState} from "react";
import {parseFeedbackPayload} from "~/lib/utils";

export function meta({}: Route.MetaArgs) {
    return [
        {title: " Resumo - Where Resumes Meet Their Match ✨"},
        {
            name: "description",
            content: "Your resume's AI wingman. We decode what employers really want, eliminate the guesswork, and turn your CV into a job-magnet. Join 100K+ career warriors who landed their dream jobs."
        },
    ];
}

export default function Home() {
    const [resumes, setResumes] = useState<Resume[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const {auth, isLoading, fs, kv} = usePuterStore();
    const navigate = useNavigate();
    const loadRequestIdRef = useRef(0);

    const handleDeleteResume = async (resume: Resume) => {
        setDeleteError(null);
        loadRequestIdRef.current += 1;
        setLoading(false);
        const targetKey = resume.kvKey || `resume:${resume.id}`;
        try {
            const filePaths = [resume.resumePath, resume.imagePath].filter(Boolean);
            const results = await Promise.allSettled(filePaths.map((path) => fs.delete(path)));
            const failedPaths = results.flatMap((result, index) =>
                result.status === "fulfilled" && result.value === true ? [] : [filePaths[index]]
            );
            const updatedResume = {
                ...resume,
                resumePath: failedPaths.includes(resume.resumePath) ? resume.resumePath : "",
                imagePath: failedPaths.includes(resume.imagePath) ? resume.imagePath : "",
            };
            const storedResume = {...updatedResume};
            delete storedResume.kvKey;

            if (failedPaths.length > 0) {
                const saved = await kv.set(targetKey, JSON.stringify(storedResume));
                if (saved !== true) {
                    setDeleteError("Some files could not be deleted, and their retry information could not be saved.");
                    return;
                }
                setResumes((prev) =>
                    prev.map((item) => (item.kvKey || `resume:${item.id}`) === targetKey ? updatedResume : item)
                );
                setDeleteError("Some resume files could not be deleted. The remaining paths were saved for retry.");
                return;
            }

            const deleted = await kv.delete(targetKey);
            if (deleted !== true) {
                const saved = await kv.set(targetKey, JSON.stringify(storedResume));
                if (saved === true) {
                    setResumes((prev) =>
                        prev.map((item) => (item.kvKey || `resume:${item.id}`) === targetKey ? updatedResume : item)
                    );
                }
                setDeleteError("Could not delete the resume record from storage. Please try again.");
                return;
            }
            setResumes((prev) =>
                prev.filter((item) => (item.kvKey || item.id) !== (resume.kvKey || resume.id))
            );
        } catch (err) {
            console.error("Failed to delete resume:", err);
            setDeleteError("Failed to delete resume. Please try again.");
        }
    };

    useEffect(() => {
        if (!isLoading && !auth.isAuthenticated) {
            navigate('/auth?next=/');
        }
    }, [isLoading, auth.isAuthenticated, navigate]);

    const loadResumes = useCallback(async () => {
        const requestId = ++loadRequestIdRef.current;
        setLoading(true);
        setLoadError(null);
        try {
            const data = (await kv.list("resume:*", true)) as KVItem[] | undefined;
            if (loadRequestIdRef.current !== requestId) return;

            const parsedResumes: Resume[] = (data || [])
                .map((item): Resume | null => {
                    try {
                        const parsed = JSON.parse(item.value) as Resume;
                        const normalizedFeedback = parseFeedbackPayload(parsed.feedback);
                        return {
                            ...parsed,
                            kvKey: item.key,
                            feedback: normalizedFeedback ?? {
                                overallScore: 0,
                                ATS: {score: 0, tips: []},
                                toneAndStyle: {score: 0, tips: []},
                                content: {score: 0, tips: []},
                                structure: {score: 0, tips: []},
                                skills: {score: 0, tips: []},
                            },
                        };
                    } catch (err) {
                        console.error("Failed to parse resume KV entry:", err);
                        return null;
                    }
                })
                .filter((item): item is Resume => item !== null);

            setResumes(parsedResumes);
        } catch (err) {
            console.error("Failed to load resumes:", err);
            if (loadRequestIdRef.current === requestId) {
                setLoadError("Failed to load your resumes. Please try again.");
            }
        } finally {
            if (loadRequestIdRef.current === requestId) {
                setLoading(false);
            }
        }
    }, [kv]);

    useEffect(() => {
        if (isLoading || !auth.isAuthenticated) return;

        loadResumes();
        return () => {
            loadRequestIdRef.current += 1;
        };
    }, [isLoading, auth.isAuthenticated, loadResumes]);

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar/>
            <section className="main-section">
                <div className="page-heading md:py-12 py-6">
                    <h1>Stop Playing Resume Roulette</h1>
                    {!loading && loadError ? (
                        <h2>We couldn&apos;t load your resumes right now.</h2>
                    ) : !loading && resumes.length === 0 ? (
                        <h2>No resumes found. Upload your first resume to get feedback.</h2>
                    ) : (
                        <h2>Our AI doesn't just read your resume—it reads the room. Get inside intel on what makes hiring
                            managers say 'YES' in 6 seconds.</h2>
                    )}
                </div>
                {deleteError && (
                    <div className="w-full max-w-2xl rounded-2xl bg-badge-red border border-rose-200 px-5 py-3 text-sm font-medium text-badge-red-text text-center">
                        {deleteError}
                    </div>
                )}
                {!loading && loadError && (
                    <div className="w-full max-w-2xl rounded-2xl bg-badge-red border border-rose-200 px-5 py-4 text-center space-y-3">
                        <p className="text-sm font-medium text-badge-red-text">{loadError}</p>
                        <button
                            type="button"
                            onClick={loadResumes}
                            className="primary-button w-fit mx-auto text-base font-semibold"
                        >
                            Retry
                        </button>
                    </div>
                )}
                {resumes.length > 0 && (
                    <div className="resumes-section">
                        {resumes.map((resume) => (
                            <ResumeCard key={resume.id} resume={resume} onDelete={handleDeleteResume}/>
                        ))}
                    </div>
                )}
                {loading && (
                    <div className="flex justify-center items-start">
                        <img src="/images/resume-scan-2.gif" alt="Scanning" className="w-1/2"/>
                    </div>
                )}
                {!loading && !loadError && resumes.length === 0 && (
                    <div className="flex flex-col items-center justify-center mt-10 gap-4">
                        <Link to="/upload" className="primary-button w-fit text-xl font-semibold">
                            Upload Resume
                        </Link>
                    </div>
                )}
            </section>
        </main>
    );
}
