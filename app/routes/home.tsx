import type {Route} from "./+types/home";
import Navbar from "~/components/Navbar";
import ResumeCard from "~/components/ResumeCard";
import {usePuterStore} from "~/lib/puter";
import {Link, useNavigate} from "react-router";
import React, {useEffect, useState} from "react";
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
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const {auth, isLoading, fs, kv} = usePuterStore();
    const navigate = useNavigate();

    const handleDeleteResume = async (resume: Resume) => {
        setDeleteError(null);
        const targetKey = resume.kvKey || `resume:${resume.id}`;
        try {
            const deleted = await kv.delete(targetKey);
            if (deleted === false) {
                setDeleteError("Could not delete resume record from storage. Please try again.");
                return;
            }
            await Promise.allSettled([
                resume.resumePath ? fs.delete(resume.resumePath) : Promise.resolve(),
                resume.imagePath ? fs.delete(resume.imagePath) : Promise.resolve(),
            ]);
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

    useEffect(() => {
        if (isLoading || !auth.isAuthenticated) return;

        let cancelled = false;
        const loadResumes = async () => {
            setLoading(true);
            try {
                const data = (await kv.list("resume:*", true)) as KVItem[] | undefined;
                if (cancelled) return;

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
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadResumes();
        return () => {
            cancelled = true;
        };
    }, [isLoading, auth.isAuthenticated, kv]);

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar/>
            <section className="main-section">
                <div className="page-heading md:py-12 py-6">
                    <h1>Stop Playing Resume Roulette</h1>
                    {!loading && resumes.length === 0 ? (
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
                {!loading && resumes.length === 0 && (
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
