"use client"

import {useCallback, useEffect, useState} from "react";
import {useNavigate} from "react-router";
import {
    AlertTriangle,
    CheckCircle2,
    Download,
    FileText,
    Loader2,
    ShieldAlert,
    Trash2,
    X,
} from "lucide-react";
import Navbar from "~/components/Navbar";
import FileStatsHeader from "~/components/wiper/File-stats-header";
import FileManager from "~/components/wiper/File-Manager";
import ResumeManager from "~/components/wiper/Resume-Manager";
import DangerZone from "~/components/wiper/Danger-zone";
import {usePuterStore} from "~/lib/puter";
import {parseFeedbackPayload} from "~/lib/utils";

export function meta() {
    return [
        {title: "Resumo | Admin Panel"},
        {name: "description", content: "Manage cloud storage, uploaded resumes, and workspace data."},
    ];
}

const IMAGE_TYPES = ["image", "jpg", "jpeg", "png", "gif", "svg", "webp"];

const WipeApp = () => {
    const {auth, isLoading, error, clearError, fs, kv} = usePuterStore();
    const navigate = useNavigate();

    const [files, setFiles] = useState<FSItem[]>([]);
    const [resumes, setResumes] = useState<Resume[]>([]);
    const [authError, setAuthError] = useState("");
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isWiping, setIsWiping] = useState(false);

    const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string>("all");
    const [viewMode, setViewMode] = useState<"list" | "grid">("list");

    const [previewFile, setPreviewFile] = useState<FSItem | null>(null);
    const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);

    const [deleteConfirmation, setDeleteConfirmation] = useState<
        | {type: "single"; file: FSItem}
        | {type: "bulk"; files: FSItem[]}
        | {type: "single-resume"; resume: Resume}
        | {type: "bulk-resumes"; resumes: Resume[]}
        | null
    >(null);

    const [statusBanner, setStatusBanner] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    const showStatus = useCallback((type: "success" | "error", message: string) => {
        setStatusBanner({type, message});
    }, []);

    useEffect(() => {
        if (!statusBanner) return;
        const timer = setTimeout(() => setStatusBanner(null), 4500);
        return () => clearTimeout(timer);
    }, [statusBanner]);

    useEffect(() => {
        if (!isLoading) {
            if (!auth.isAuthenticated) {
                navigate("/auth?next=/admin");
            } else if (auth.user?.username !== import.meta.env.VITE_AUTHER) {
                setAuthError("Unauthorized user detected. Administrator access is required.");
            } else {
                setAuthError("");
            }
        }
    }, [isLoading, auth.isAuthenticated, auth.user?.username, navigate]);

    const getFileType = (fileName: string): string => {
        const parts = fileName.split(".");
        if (parts.length < 2) return "unknown";
        return parts.pop()!.toLowerCase();
    };

    const loadFiles = useCallback(async () => {
        setIsRefreshing(true);
        try {
            const [rawFilesResult, rawKvResult] = await Promise.all([
                fs.readDir("./"),
                kv.list("resume:*", true) as Promise<KVItem[] | undefined>,
            ]);

            const rawFiles = rawFilesResult || [];
            const mapped: FSItem[] = rawFiles.map((file, index) => ({
                id: String(index + 1),
                uid: file.id || `file_${index + 1}`,
                name: file.name,
                path: file.path,
                is_dir: file.is_dir,
                parent_id: file.parent_id,
                parent_uid: file.parent_uid,
                created: file.created || Date.now(),
                modified: file.modified || Date.now(),
                accessed: file.accessed || Date.now(),
                size: file.size || 0,
                writable: file.writable ?? true,
                fileType: getFileType(file.name) || "unknown",
                shared: file.shared ?? false,
                version: file.version || 1,
                permissions: file.permissions || ["read", "write"],
            }));
            setFiles(mapped);

            const parsedResumes: Resume[] = (rawKvResult || [])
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
                    } catch {
                        return null;
                    }
                })
                .filter((item): item is Resume => item !== null);
            setResumes(parsedResumes);
        } catch (err) {
            console.error("Failed to load admin data:", err);
            showStatus("error", "Failed to load cloud files. Please try refreshing.");
        } finally {
            setIsRefreshing(false);
        }
    }, [fs, kv, showStatus]);

    useEffect(() => {
        if (!isLoading && auth.isAuthenticated && auth.user?.username === import.meta.env.VITE_AUTHER) {
            loadFiles();
        }
    }, [isLoading, auth.isAuthenticated, auth.user?.username, loadFiles]);

    useEffect(() => {
        return () => {
            if (previewImageUrl) {
                URL.revokeObjectURL(previewImageUrl);
            }
        };
    }, [previewImageUrl]);

    const formatFileSize = (bytes: number): string => {
        if (!bytes || bytes <= 0) return "0 Bytes";
        const k = 1024;
        const sizes = ["Bytes", "KB", "MB", "GB"];
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
        return `${Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
    };

    const formatDate = (timestamp: number): string => {
        return new Date(timestamp).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const closePreview = () => {
        if (previewImageUrl) {
            URL.revokeObjectURL(previewImageUrl);
            setPreviewImageUrl(null);
        }
        setPreviewFile(null);
        setIsPreviewLoading(false);
    };

    const handlePreview = async (file: FSItem) => {
        if (previewImageUrl) {
            URL.revokeObjectURL(previewImageUrl);
            setPreviewImageUrl(null);
        }
        setPreviewFile(file);

        if (!file.is_dir && IMAGE_TYPES.includes(file.fileType || "")) {
            setIsPreviewLoading(true);
            try {
                const blob = await fs.read(file.path);
                if (blob) {
                    setPreviewImageUrl(URL.createObjectURL(blob));
                }
            } catch (err) {
                console.error("Preview load failed:", err);
            } finally {
                setIsPreviewLoading(false);
            }
        }
    };

    const handleDownload = async (file: FSItem) => {
        if (file.is_dir) return;
        try {
            const blob = await fs.read(file.path);
            if (!blob) {
                showStatus("error", `Could not read "${file.name}" for download.`);
                return;
            }
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = file.name;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);
            showStatus("success", `Downloaded "${file.name}".`);
        } catch (err) {
            console.error("Download failed:", err);
            showStatus("error", `Failed to download "${file.name}".`);
        }
    };

    const handleDelete = (file: FSItem) => {
        setDeleteConfirmation({type: "single", file});
    };

    const handleBulkDelete = () => {
        const filesToDelete = files.filter((file) => selectedFiles.has(file.id));
        if (filesToDelete.length > 0) {
            setDeleteConfirmation({type: "bulk", files: filesToDelete});
        }
    };

    const handleDeleteResume = (resume: Resume) => {
        setDeleteConfirmation({type: "single-resume", resume});
    };

    const handleBulkDeleteResumes = (targets: Resume[]) => {
        if (targets.length > 0) {
            setDeleteConfirmation({type: "bulk-resumes", resumes: targets});
        }
    };

    const confirmDelete = async () => {
        if (!deleteConfirmation) return;

        setIsDeleting(true);
        try {
            if (deleteConfirmation.type === "single") {
                const target = deleteConfirmation.file;
                await fs.delete(target.path);
                setFiles((prev) => prev.filter((f) => f.id !== target.id));
                setSelectedFiles((prev) => {
                    const next = new Set(prev);
                    next.delete(target.id);
                    return next;
                });
                showStatus("success", `Deleted "${target.name}".`);
            } else if (deleteConfirmation.type === "bulk") {
                const targets = deleteConfirmation.files;
                for (const file of targets) {
                    await fs.delete(file.path);
                }
                const idsToDelete = new Set(targets.map((f) => f.id));
                setFiles((prev) => prev.filter((f) => !idsToDelete.has(f.id)));
                setSelectedFiles(new Set());
                showStatus("success", `Deleted ${targets.length} selected items.`);
            } else if (deleteConfirmation.type === "single-resume") {
                const target = deleteConfirmation.resume;
                const key = target.kvKey || `resume:${target.id}`;
                await kv.delete(key);
                await Promise.allSettled([
                    target.resumePath ? fs.delete(target.resumePath) : Promise.resolve(),
                    target.imagePath ? fs.delete(target.imagePath) : Promise.resolve(),
                ]);
                setResumes((prev) => prev.filter((r) => (r.kvKey || r.id) !== key));
                const deletedPaths = new Set([target.resumePath, target.imagePath].filter(Boolean));
                if (deletedPaths.size > 0) {
                    setFiles((prev) => prev.filter((f) => !deletedPaths.has(f.path)));
                }
                showStatus("success", `Deleted resume card "${target.companyName || target.jobTitle || target.id}".`);
            } else {
                const targets = deleteConfirmation.resumes;
                const deletedKeys = new Set<string>();
                const deletedPaths = new Set<string>();
                for (const target of targets) {
                    const key = target.kvKey || `resume:${target.id}`;
                    await kv.delete(key);
                    deletedKeys.add(key);
                    if (target.resumePath) deletedPaths.add(target.resumePath);
                    if (target.imagePath) deletedPaths.add(target.imagePath);
                    await Promise.allSettled([
                        target.resumePath ? fs.delete(target.resumePath) : Promise.resolve(),
                        target.imagePath ? fs.delete(target.imagePath) : Promise.resolve(),
                    ]);
                }
                setResumes((prev) => prev.filter((r) => !deletedKeys.has(r.kvKey || r.id)));
                if (deletedPaths.size > 0) {
                    setFiles((prev) => prev.filter((f) => !deletedPaths.has(f.path)));
                }
                showStatus("success", `Deleted ${targets.length} resume review cards.`);
            }
        } catch (err) {
            console.error("Delete failed:", err);
            showStatus("error", "Failed to delete one or more items. Please try again.");
        } finally {
            setIsDeleting(false);
            setDeleteConfirmation(null);
        }
    };

    const handleWipeAll = async () => {
        setIsWiping(true);
        try {
            for (const file of files) {
                await fs.delete(file.path);
            }
            await kv.flush();
            setFiles([]);
            setResumes([]);
            setSelectedFiles(new Set());
            showStatus("success", "All cloud files and key-value records have been wiped.");
        } catch (err) {
            console.error("Wipe failed:", err);
            showStatus("error", "Workspace wipe encountered an error. Please refresh and verify.");
        } finally {
            setIsWiping(false);
        }
    };

    if (isLoading) {
        return (
            <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex flex-col">
                <Navbar/>
                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="bg-white/95 backdrop-blur-md border border-indigo-100 rounded-2xl shadow-sm p-8 text-center max-w-sm w-full">
                        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto mb-4"/>
                        <p className="text-gray-900 font-semibold text-lg">Loading Admin Console</p>
                        <p className="text-dark-200 text-sm mt-1">Connecting to your Puter cloud workspace...</p>
                    </div>
                </div>
            </main>
        );
    }

    if (error || authError) {
        const displayMessage = error || authError;
        return (
            <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex flex-col">
                <Navbar/>
                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="bg-white/95 backdrop-blur-md border border-rose-200 rounded-2xl shadow-sm p-7 max-w-md w-full text-center">
                        <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <ShieldAlert className="w-7 h-7"/>
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">
                            {error ? "Connection Error" : "Access Restricted"}
                        </h2>
                        <p className="text-dark-200 text-sm mb-6">{displayMessage}</p>
                        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                            {error && (
                                <button
                                    type="button"
                                    onClick={clearError}
                                    className="px-5 py-2.5 rounded-full primary-gradient text-white text-sm font-semibold cursor-pointer"
                                >
                                    Try Again
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => navigate("/")}
                                className="px-5 py-2.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold cursor-pointer"
                            >
                                Back to Dashboard
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen pb-12">
            <Navbar/>

            <div className="container mx-auto px-4 pt-6 sm:pt-8 max-w-7xl">
                {statusBanner && (
                    <div
                        className={`mb-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xs ${
                            statusBanner.type === "success"
                                ? "bg-badge-green border-emerald-200 text-badge-green-text"
                                : "bg-badge-red border-rose-200 text-badge-red-text"
                        }`}
                    >
                        <div className="flex items-center gap-2.5">
                            {statusBanner.type === "success" ? (
                                <CheckCircle2 className="w-4 h-4 flex-shrink-0"/>
                            ) : (
                                <AlertTriangle className="w-4 h-4 flex-shrink-0"/>
                            )}
                            <span>{statusBanner.message}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setStatusBanner(null)}
                            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                            aria-label="Dismiss notification"
                        >
                            <X className="w-4 h-4"/>
                        </button>
                    </div>
                )}

                <FileStatsHeader
                    user={auth.user}
                    files={files}
                    formatFileSize={formatFileSize}
                    onRefresh={loadFiles}
                    isRefreshing={isRefreshing}
                />

                <ResumeManager
                    resumes={resumes}
                    onDeleteResume={handleDeleteResume}
                    onBulkDeleteResumes={handleBulkDeleteResumes}
                    isDeleting={isDeleting}
                />

                <FileManager
                    files={files}
                    selectedFiles={selectedFiles}
                    setSelectedFiles={setSelectedFiles}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    selectedCategory={selectedCategory}
                    setSelectedCategory={setSelectedCategory}
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                    onPreview={handlePreview}
                    onDownload={handleDownload}
                    onDelete={handleDelete}
                    onBulkDelete={handleBulkDelete}
                    formatFileSize={formatFileSize}
                    formatDate={formatDate}
                    isDeleting={isDeleting}
                />

                <DangerZone
                    files={files}
                    formatFileSize={formatFileSize}
                    onWipeAll={handleWipeAll}
                    isWiping={isWiping}
                />

                {/* File Preview Modal */}
                {previewFile && (
                    <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                        <div className="bg-white border border-indigo-100 rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-2xl max-h-[90vh] overflow-auto">
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                                        <FileText className="w-4 h-4"/>
                                    </div>
                                    <h3 className="text-lg sm:text-xl font-bold text-gray-900 truncate">
                                        {previewFile.name}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={closePreview}
                                    className="p-2 hover:bg-gray-100 text-gray-500 rounded-xl transition-colors flex-shrink-0 cursor-pointer"
                                    aria-label="Close preview"
                                >
                                    <X className="w-5 h-5"/>
                                </button>
                            </div>

                            {isPreviewLoading && (
                                <div className="flex items-center justify-center py-8 bg-slate-50 rounded-xl mb-4">
                                    <Loader2 className="w-6 h-6 text-indigo-600 animate-spin"/>
                                </div>
                            )}

                            {previewImageUrl && !isPreviewLoading && (
                                <div className="bg-slate-50 border border-gray-200 rounded-xl p-3 mb-4 flex justify-center">
                                    <img
                                        src={previewImageUrl}
                                        alt={previewFile.name}
                                        className="max-h-64 rounded-lg object-contain"
                                    />
                                </div>
                            )}

                            <div className="bg-slate-50/80 border border-gray-200/80 rounded-xl p-4 mb-5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-xs font-medium text-dark-200 uppercase tracking-wide">Path</span>
                                        <p className="text-gray-900 font-medium break-all mt-0.5">{previewFile.path}</p>
                                    </div>
                                    <div>
                                        <span className="text-xs font-medium text-dark-200 uppercase tracking-wide">Size</span>
                                        <p className="text-gray-900 font-medium mt-0.5">
                                            {previewFile.is_dir ? "Folder" : formatFileSize(previewFile.size || 0)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-xs font-medium text-dark-200 uppercase tracking-wide">Modified</span>
                                        <p className="text-gray-900 font-medium mt-0.5">{formatDate(previewFile.modified)}</p>
                                    </div>
                                    <div>
                                        <span className="text-xs font-medium text-dark-200 uppercase tracking-wide">Type</span>
                                        <p className="text-gray-900 font-medium mt-0.5">
                                            {previewFile.is_dir ? "Directory" : previewFile.fileType?.toUpperCase() || "File"}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                                <button
                                    type="button"
                                    onClick={closePreview}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors text-sm font-semibold cursor-pointer"
                                >
                                    Close
                                </button>
                                {!previewFile.is_dir && (
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(previewFile)}
                                        className="flex-1 primary-gradient hover:opacity-95 text-white px-4 py-2.5 rounded-xl transition-opacity flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
                                    >
                                        <Download className="w-4 h-4"/>
                                        Download File
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Delete Confirmation Modal */}
                {deleteConfirmation && (
                    <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                        <div className="bg-white border border-rose-100 rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-md">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-11 h-11 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                                    <Trash2 className="w-5 h-5"/>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Confirm Deletion</h3>
                                    <p className="text-rose-600 text-sm">This action cannot be undone</p>
                                </div>
                            </div>

                            <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-4 mb-5">
                                {deleteConfirmation.type === "single" ? (
                                    <div>
                                        <p className="text-rose-900 text-sm mb-1">You are about to permanently delete:</p>
                                        <p className="text-rose-700 font-semibold text-sm break-all">
                                            {deleteConfirmation.file.name}
                                        </p>
                                        {!deleteConfirmation.file.is_dir && (
                                            <p className="text-rose-600 text-xs mt-1">
                                                Size: {formatFileSize(deleteConfirmation.file.size || 0)}
                                            </p>
                                        )}
                                    </div>
                                ) : deleteConfirmation.type === "bulk" ? (
                                    <div>
                                        <p className="text-rose-900 text-sm font-medium mb-2">
                                            You are about to delete {deleteConfirmation.files.length} items:
                                        </p>
                                        <div className="max-h-32 overflow-y-auto space-y-1">
                                            {deleteConfirmation.files.map((file) => (
                                                <p key={file.id} className="text-rose-700 text-xs truncate">
                                                    • {file.name}
                                                </p>
                                            ))}
                                        </div>
                                        <p className="text-rose-600 text-xs font-medium mt-2">
                                            Total size:{" "}
                                            {formatFileSize(
                                                deleteConfirmation.files.reduce((sum, f) => sum + (f.size || 0), 0)
                                            )}
                                        </p>
                                    </div>
                                ) : deleteConfirmation.type === "single-resume" ? (
                                    <div>
                                        <p className="text-rose-900 text-sm mb-1">
                                            You are about to permanently delete this resume review card and its files:
                                        </p>
                                        <p className="text-rose-700 font-semibold text-sm break-all">
                                            {deleteConfirmation.resume.companyName || "Untitled Company"} —{" "}
                                            {deleteConfirmation.resume.jobTitle || "Resume Review"}
                                        </p>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-rose-900 text-sm font-medium mb-2">
                                            You are about to delete {deleteConfirmation.resumes.length} resume review cards and their files:
                                        </p>
                                        <div className="max-h-32 overflow-y-auto space-y-1">
                                            {deleteConfirmation.resumes.map((resume) => (
                                                <p key={resume.kvKey || resume.id} className="text-rose-700 text-xs truncate">
                                                    • {resume.companyName || "Untitled Company"} — {resume.jobTitle || "Resume Review"}
                                                </p>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setDeleteConfirmation(null)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors text-sm font-semibold cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    disabled={isDeleting}
                                    className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white rounded-xl transition-colors font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    {isDeleting ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin"/>
                                            Deleting...
                                        </>
                                    ) : (
                                        "Delete"
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
};

export default WipeApp;
