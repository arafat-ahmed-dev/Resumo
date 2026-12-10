import React from "react";
import {
    Code2,
    FileText,
    Files,
    Folder,
    HardDrive,
    Image as ImageIcon,
    RefreshCw,
    ShieldCheck,
} from "lucide-react";

interface FileStatsHeaderProps {
    user: PuterUser | null;
    files: FSItem[];
    formatFileSize: (bytes: number) => string;
    onRefresh: () => void;
    isRefreshing: boolean;
}

const FILE_TYPE_CATEGORIES: Record<string, string[]> = {
    images: ["image", "jpg", "jpeg", "png", "gif", "svg", "webp"],
    documents: ["pdf", "doc", "docx", "txt", "rtf", "odt"],
    media: ["audio", "video", "mp3", "mp4", "avi", "mov", "wav"],
    code: ["javascript", "typescript", "python", "java", "cpp", "html", "css", "json", "js", "ts"],
    archives: ["zip", "rar", "tar", "gz", "7z"],
    data: ["csv", "xml", "sql", "database"],
};

const FileStatsHeader = ({
    user,
    files,
    formatFileSize,
    onRefresh,
    isRefreshing,
}: FileStatsHeaderProps) => {
    const stats = files.reduce(
        (acc, file) => {
            if (file.is_dir) {
                acc.directories = (acc.directories || 0) + 1;
            } else {
                acc.files = (acc.files || 0) + 1;
                const type = file.fileType || "other";

                let matched = false;
                for (const [category, types] of Object.entries(FILE_TYPE_CATEGORIES)) {
                    if (types.includes(type)) {
                        acc[category] = (acc[category] || 0) + 1;
                        matched = true;
                        break;
                    }
                }
                if (!matched) {
                    acc.other = (acc.other || 0) + 1;
                }
            }
            return acc;
        },
        {} as Record<string, number>
    );

    const totalSize = files.reduce((total, file) => total + (file.size || 0), 0);
    const totalFilesCount = stats.files || 0;

    const breakdownSegments = [
        {label: "Documents", count: stats.documents || 0, color: "bg-indigo-500"},
        {label: "Images", count: stats.images || 0, color: "bg-emerald-500"},
        {label: "Code", count: stats.code || 0, color: "bg-amber-500"},
        {
            label: "Other",
            count: Math.max(0, totalFilesCount - (stats.documents || 0) - (stats.images || 0) - (stats.code || 0)),
            color: "bg-rose-400",
        },
    ];

    const statCards = [
        {
            label: "Total Files",
            value: stats.files || 0,
            icon: Files,
            iconBg: "bg-indigo-50 text-indigo-600",
        },
        {
            label: "Folders",
            value: stats.directories || 0,
            icon: Folder,
            iconBg: "bg-sky-50 text-sky-600",
        },
        {
            label: "Images",
            value: stats.images || 0,
            icon: ImageIcon,
            iconBg: "bg-emerald-50 text-emerald-600",
        },
        {
            label: "Documents",
            value: stats.documents || 0,
            icon: FileText,
            iconBg: "bg-rose-50 text-rose-600",
        },
        {
            label: "Code & Config",
            value: stats.code || 0,
            icon: Code2,
            iconBg: "bg-amber-50 text-amber-600",
        },
        {
            label: "Storage Used",
            value: formatFileSize(totalSize),
            icon: HardDrive,
            iconBg: "bg-purple-50 text-purple-600",
        },
    ];

    return (
        <div className="space-y-5 sm:space-y-6 mb-6 sm:mb-8">
            {/* Hero Admin Header Card */}
            <div className="gradient-border shadow-xs">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4">
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl primary-gradient flex items-center justify-center shadow-xs flex-shrink-0">
                                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-white"/>
                            </div>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-xl sm:text-2xl font-bold text-gradient tracking-tight">
                                        Admin Storage Console
                                    </h2>
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-badge-green text-badge-green-text px-2.5 py-0.5 text-xs font-semibold">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                                        {user?.username ? `${user.username} · Connected` : "Connected"}
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm text-dark-200 mt-1">
                                    Manage resume review cards, inspect cloud storage, and control workspace data.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-shrink-0">
                            <span className="text-xs font-medium text-dark-200 bg-slate-50 border border-gray-200/80 rounded-full px-3 py-1.5">
                                {files.length} {files.length === 1 ? "item" : "items"} · {formatFileSize(totalSize)}
                            </span>
                            <button
                                type="button"
                                onClick={onRefresh}
                                disabled={isRefreshing}
                                className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs sm:text-sm font-medium text-dark-200 hover:bg-indigo-50/70 hover:border-indigo-200 hover:text-indigo-700 transition-all cursor-pointer disabled:opacity-60"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? "animate-spin text-indigo-600" : ""}`}/>
                                <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
                            </button>
                        </div>
                    </div>

                    {/* Storage Composition Bar */}
                    {totalFilesCount > 0 && (
                        <div className="mt-5 pt-4 border-t border-gray-100">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-dark-200 mb-2">
                                <span className="font-medium text-gray-700">Storage Breakdown ({totalFilesCount} files)</span>
                                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                                    {breakdownSegments.map((seg) => (
                                        <span key={seg.label} className="inline-flex items-center gap-1.5">
                                            <span className={`w-2 h-2 rounded-full ${seg.color}`}></span>
                                            {seg.label}: <strong className="text-gray-800">{seg.count}</strong>
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden flex">
                                {breakdownSegments.map((seg) => {
                                    const pct = totalFilesCount > 0 ? (seg.count / totalFilesCount) * 100 : 0;
                                    if (pct <= 0) return null;
                                    return (
                                        <div
                                            key={seg.label}
                                            style={{width: `${pct}%`}}
                                            className={`${seg.color} h-full transition-all duration-500`}
                                            title={`${seg.label}: ${seg.count}`}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* KPI Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {statCards.map((stat) => {
                    const Icon = stat.icon;
                    return (
                        <div
                            key={stat.label}
                            className="bg-white/95 backdrop-blur-sm border border-indigo-100/80 rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:border-indigo-200 transition-all"
                        >
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                                <span className="text-xs font-medium text-dark-200 truncate">{stat.label}</span>
                                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.iconBg}`}>
                                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4"/>
                                </div>
                            </div>
                            <p className="text-lg sm:text-2xl font-bold text-gray-900 tracking-tight truncate">
                                {stat.value}
                            </p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default FileStatsHeader;
