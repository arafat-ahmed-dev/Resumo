"use client"

import {useCallback, useEffect, useRef, useState} from "react";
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
    const previewRequestIdRef = useRef(0);
    const loadGenerationRef = useRef(0);
    const mutationActiveRef = useRef(false);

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
        if (mutationActiveRef.current) return;
        const requestId = ++loadGenerationRef.current;
        setIsRefreshing(true);
        try {
            const [rawFilesResult, rawKvResult] = await Promise.all([
                fs.readDir("./"),
                kv.list("resume:*", true) as Promise<KVItem[] | undefined>,
            ]);
            if (loadGenerationRef.current !== requestId) return;

            const rawFiles = rawFilesResult || [];
            const mapped: FSItem[] = rawFiles.map((file) => {
                const persistentId = file.id || file.path;
                return {
                    id: persistentId,
                    uid: file.uid || persistentId,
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
                };
            });
            setFiles(mapped);
            const validIds = new Set(mapped.map((f) => f.id));
            setSelectedFiles((prev) => {
                let changed = false;
                const next = new Set<string>();
                for (const id of prev) {
                    if (validIds.has(id)) {
                        next.add(id);
                    } else {
                        changed = true;
                    }
                }
                return changed ? next : prev;
            });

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
            if (loadGenerationRef.current === requestId) {
                console.error("Failed to load admin data:", err);
                showStatus("error", "Failed to load cloud files. Please try refreshing.");
            }
        } finally {
            if (loadGenerationRef.current === requestId) {
                setIsRefreshing(false);
            }
        }
    }, [fs, kv, showStatus]);

    useEffect(() => {
        if (!isLoading && auth.isAuthenticated && auth.user?.username === import.meta.env.VITE_AUTHER) {
            loadFiles();
        }
    }, [isLoading, auth.isAuthenticated, auth.user?.username, loadFiles]);

    useEffect(() => {
        return () => {
            previewRequestIdRef.current += 1;
        };
    }, []);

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
        previewRequestIdRef.current += 1;
        if (previewImageUrl) {
            URL.revokeObjectURL(previewImageUrl);
            setPreviewImageUrl(null);
        }
        setPreviewFile(null);
        setIsPreviewLoading(false);
    };

    const handlePreview = async (file: FSItem) => {
        const requestId = ++previewRequestIdRef.current;
        if (previewImageUrl) {
            URL.revokeObjectURL(previewImageUrl);
            setPreviewImageUrl(null);
        }
        setPreviewFile(file);

        if (!file.is_dir && IMAGE_TYPES.includes(file.fileType || "")) {
            setIsPreviewLoading(true);
            try {
                const blob = await fs.read(file.path);
                if (previewRequestIdRef.current !== requestId) return;
                if (blob) {
                    setPreviewImageUrl(URL.createObjectURL(blob));
                }
            } catch (err) {
                if (previewRequestIdRef.current === requestId) {
                    console.error("Preview load failed:", err);
                }
            } finally {
                if (previewRequestIdRef.current === requestId) {
                    setIsPreviewLoading(false);
                }
            }
        } else {
            setIsPreviewLoading(false);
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

    const deleteAssociatedFiles = async (target: Resume): Promise<{deletedPaths: string[]; failedPaths: string[]}> => {
        const candidatePaths = [target.resumePath, target.imagePath].filter(
            (path): path is string => Boolean(path)
        );
        const results = await Promise.allSettled(candidatePaths.map((path) => fs.delete(path)));
        const deletedPaths: string[] = [];
        const failedPaths: string[] = [];
        results.forEach((result, idx) => {
            const path = candidatePaths[idx];
            if (result.status === "fulfilled" && result.value === true) {
                deletedPaths.push(path);
            } else {
                if (result.status === "rejected") {
                    console.error(`Failed to delete associated file "${path}":`, result.reason);
                }
                failedPaths.push(path);
            }
        });
        return {deletedPaths, failedPaths};
    };

    const beginMutation = () => {
        mutationActiveRef.current = true;
        loadGenerationRef.current += 1;
        setIsRefreshing(false);
    };

    const removeDeletedFile = (target: FSItem) => {
        setFiles((prev) => prev.filter((file) => file.id !== target.id));
        setSelectedFiles((prev) => {
            const next = new Set(prev);
            next.delete(target.id);
            return next;
        });
    };

    const confirmDelete = async () => {
        if (!deleteConfirmation) return;

        beginMutation();
        setIsDeleting(true);
        try {
            if (deleteConfirmation.type === "single") {
                const target = deleteConfirmation.file;
                const deleted = await fs.delete(target.path);
                if (deleted !== true) {
                    showStatus("error", `Could not delete "${target.name}". Please try again.`);
                    return;
                }
                removeDeletedFile(target);
                showStatus("success", `Deleted "${target.name}".`);
            } else if (deleteConfirmation.type === "bulk") {
                const targets = deleteConfirmation.files;
                const failedFiles: FSItem[] = [];
                for (const file of targets) {
                    try {
                        const deleted = await fs.delete(file.path);
                        if (deleted === true) {
                            removeDeletedFile(file);
                        } else {
                            failedFiles.push(file);
                        }
                    } catch (err) {
                        console.error(`Failed to delete "${file.path}":`, err);
                        failedFiles.push(file);
                    }
                }
                if (failedFiles.length > 0) {
                    showStatus("error", `Deleted ${targets.length - failedFiles.length} of ${targets.length} items. Failed items remain available for retry.`);
                } else {
                    showStatus("success", `Deleted ${targets.length} selected items.`);
                }
            } else if (deleteConfirmation.type === "single-resume") {
                const target = deleteConfirmation.resume;
                const key = target.kvKey || `resume:${target.id}`;
                const deleted = await kv.delete(key);
                if (deleted === false || deleted === undefined) {
                    showStatus("error", `Could not delete resume record "${target.companyName || target.jobTitle || target.id}" from storage.`);
                    return;
                }
                const {deletedPaths, failedPaths} = await deleteAssociatedFiles(target);
                setResumes((prev) => prev.filter((r) => (r.kvKey || r.id) !== key));
                if (deletedPaths.length > 0) {
                    const deletedSet = new Set(deletedPaths);
                    setFiles((prev) => prev.filter((f) => !deletedSet.has(f.path)));
                }
                if (failedPaths.length > 0) {
                    showStatus("error", `Deleted resume record, but failed to delete ${failedPaths.length} associated file(s). Please retry.`);
                } else {
                    showStatus("success", `Deleted resume card "${target.companyName || target.jobTitle || target.id}".`);
                }
            } else {
                const targets = deleteConfirmation.resumes;
                const deletedKeys = new Set<string>();
                const deletedPaths = new Set<string>();
                const failedFilePaths: string[] = [];
                let kvFailure = false;
                try {
                    for (const target of targets) {
                        const key = target.kvKey || `resume:${target.id}`;
                        const deleted = await kv.delete(key);
                        if (deleted === false || deleted === undefined) {
                            kvFailure = true;
                            break;
                        }
                        deletedKeys.add(key);
                        const {deletedPaths: itemDeleted, failedPaths: itemFailed} = await deleteAssociatedFiles(target);
                        itemDeleted.forEach((p) => deletedPaths.add(p));
                        failedFilePaths.push(...itemFailed);
                    }
                } finally {
                    if (deletedKeys.size > 0) {
                        setResumes((prev) => prev.filter((r) => !deletedKeys.has(r.kvKey || r.id)));
                    }
                    if (deletedPaths.size > 0) {
                        setFiles((prev) => prev.filter((f) => !deletedPaths.has(f.path)));
                    }
                }
                if (kvFailure) {
                    showStatus("error", `Deleted ${deletedKeys.size} of ${targets.length} resume records before an error occurred. Remaining items are kept for retry.`);
                } else if (failedFilePaths.length > 0) {
                    showStatus("error", `Deleted ${deletedKeys.size} resume records, but failed to delete ${failedFilePaths.length} associated file(s). Please retry.`);
                } else {
                    showStatus("success", `Deleted ${targets.length} resume review cards.`);
                }
            }
        } catch (err) {
            console.error("Delete failed:", err);
            showStatus("error", "Failed to delete one or more items. Please try again.");
        } finally {
            setIsDeleting(false);
            setDeleteConfirmation(null);
            mutationActiveRef.current = false;
        }
    };

    const handleWipeAll = async () => {
        beginMutation();
        setIsWiping(true);
        try {
            const failedFiles: FSItem[] = [];
            for (const file of files) {
                try {
                    const deleted = await fs.delete(file.path);
                    if (deleted === true) {
                        removeDeletedFile(file);
                    } else {
                        failedFiles.push(file);
                    }
                } catch (err) {
                    console.error(`Failed to delete "${file.path}" during workspace wipe:`, err);
                    failedFiles.push(file);
                }
            }
            if (failedFiles.length > 0) {
                showStatus("error", `Could not delete ${failedFiles.length} file(s). They remain available for retry.`);
                return;
            }
            const flushed = await kv.flush();
            if (flushed !== true) {
                showStatus("error", "Could not confirm removal of resume records. Please retry the workspace wipe.");
                return;
            }
            setResumes([]);
            setSelectedFiles(new Set());
            showStatus("success", "All cloud files and key-value records have been wiped.");
        } catch (err) {
            console.error("Wipe failed:", err);
            showStatus("error", "Workspace wipe encountered an error. Please refresh and verify.");
        } finally {
            setIsWiping(false);
            mutationActiveRef.current = false;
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
                    hasResumes={resumes.length > 0}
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
