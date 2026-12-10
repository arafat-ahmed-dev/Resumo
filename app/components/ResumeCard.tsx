import {Link} from "react-router";
import ScoreCircle from "~/components/ScoreCircle";
import React, {useEffect, useState} from "react";
import {Loader2, Trash2} from "lucide-react";
import {usePuterStore} from "~/lib/puter";

interface ResumeCardProps {
    resume: Resume;
    onDelete?: (resume: Resume) => Promise<void> | void;
}

const ResumeCard = ({resume, onDelete}: ResumeCardProps) => {
    const [resumeUrl, setResumeUrl] = useState("");
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const {fs} = usePuterStore();

    useEffect(() => {
        let objectUrl = "";
        let cancelled = false;

        const loadResume = async () => {
            setResumeUrl("");
            if (!resume.imagePath) return;
            try {
                const blob = await fs.read(resume.imagePath);
                if (!blob || cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setResumeUrl(objectUrl);
            } catch (err) {
                console.error("Failed to load resume preview image:", err);
            }
        };

        loadResume();
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [resume.imagePath, fs]);

    const score = resume.feedback?.overallScore ?? 0;

    const handleConfirmDelete = async () => {
        if (!onDelete || isDeleting) return;
        setIsDeleting(true);
        try {
            await onDelete(resume);
        } finally {
            setIsDeleting(false);
            setConfirmDelete(false);
        }
    };

    return (
        <div className="resume-card animate-in fade-in duration-1000 relative group">
            <div className="resume-card-header px-2">
                <Link
                    to={`/resume/${resume.id}`}
                    state={{secret: resume.jobTitle}}
                    className="flex flex-col gap-2 max-w-[70%] min-w-0 flex-1"
                >
                    <h2
                        className="text-black font-bold break-words truncate"
                        title={resume.companyName || "Company"}
                    >
                        {resume.companyName || "Untitled Company"}
                    </h2>
                    <h3
                        className="text-lg text-gray-500 break-words truncate"
                        title={resume.jobTitle || "Role"}
                    >
                        {resume.jobTitle || "Resume Review"}
                    </h3>
                </Link>

                <div className="flex items-center gap-2 flex-shrink-0">
                    <Link
                        to={`/resume/${resume.id}`}
                        state={{secret: resume.jobTitle}}
                        aria-label={`View ${resume.jobTitle || "resume"} score`}
                    >
                        <ScoreCircle score={score}/>
                    </Link>
                    {onDelete && !confirmDelete && (
                        <button
                            type="button"
                            onClick={() => setConfirmDelete(true)}
                            className="p-2 rounded-full text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete resume review"
                            aria-label="Delete resume review"
                        >
                            <Trash2 className="w-4 h-4"/>
                        </button>
                    )}
                </div>
            </div>

            {confirmDelete && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                    <span className="font-medium text-rose-800">Delete this review?</span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            disabled={isDeleting}
                            className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirmDelete}
                            disabled={isDeleting}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                            {isDeleting ? <Loader2 className="w-3 h-3 animate-spin"/> : null}
                            {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            )}

            <Link
                to={`/resume/${resume.id}`}
                state={{secret: resume.jobTitle}}
                aria-label={`View ${resume.jobTitle || "resume"} preview`}
                className="gradient-border fade-in duration-1000 animate-in block"
            >
                <div className="relative w-full h-[350px] max-sm:h-[200px]">
                    {!resumeUrl && (
                        <div className="absolute inset-0 bg-gray-200 animate-pulse rounded-md"/>
                    )}
                    {resumeUrl && (
                        <img
                            src={resumeUrl}
                            alt={resume.jobTitle || "Resume preview"}
                            className="w-full h-full object-cover object-top rounded-md transition-opacity duration-500 opacity-100"
                        />
                    )}
                </div>
            </Link>
        </div>
    );
};

export default ResumeCard;
