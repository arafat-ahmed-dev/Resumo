"use client"

import {useMemo, useState} from "react";
import {
    ArrowDown,
    ArrowUp,
    Code2,
    Download,
    Eye,
    FileArchive,
    FileSpreadsheet,
    FileText,
    Folder,
    FolderOpen,
    Image as ImageIcon,
    LayoutGrid,
    List,
    Music,
    Search,
    Trash2,
    Video,
    X,
} from "lucide-react";
import {Input} from "~/components/ui/input";
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "~/components/ui/select";
import {Button} from "~/components/ui/button";
import {Card, CardContent, CardHeader, CardTitle} from "~/components/ui/card";
import {Badge} from "~/components/ui/badge";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "~/components/ui/table";

interface FileManagerProps {
    files: FSItem[];
    selectedFiles: Set<string>;
    setSelectedFiles: (files: Set<string>) => void;
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    selectedCategory: string;
    setSelectedCategory: (category: string) => void;
    viewMode: "list" | "grid";
    setViewMode: (mode: "list" | "grid") => void;
    onPreview: (file: FSItem) => void;
    onDownload: (file: FSItem) => void;
    onDelete: (file: FSItem) => void;
    onBulkDelete: () => void;
    formatFileSize: (bytes: number) => string;
    formatDate: (timestamp: number) => string;
    isDeleting: boolean;
}

type SortField = "name" | "size" | "modified";
type SortDirection = "asc" | "desc";

const FILE_TYPE_CATEGORIES: Record<string, string[]> = {
    images: ["image", "jpg", "jpeg", "png", "gif", "svg", "webp"],
    documents: ["pdf", "doc", "docx", "txt", "rtf", "odt"],
    media: ["audio", "video", "mp3", "mp4", "avi", "mov", "wav"],
    code: ["javascript", "typescript", "python", "java", "cpp", "html", "css", "json", "js", "ts"],
    archives: ["zip", "rar", "tar", "gz", "7z"],
    data: ["csv", "xml", "sql", "database"],
};

const FileManager = ({
    files,
    selectedFiles,
    setSelectedFiles,
    searchTerm,
    setSearchTerm,
    selectedCategory,
    setSelectedCategory,
    viewMode,
    setViewMode,
    onPreview,
    onDownload,
    onDelete,
    onBulkDelete,
    formatFileSize,
    formatDate,
    isDeleting,
}: FileManagerProps) => {
    const [sortField, setSortField] = useState<SortField>("modified");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

    const filteredFiles = useMemo(() => {
        const filtered = files.filter((file) => {
            const matchesSearch =
                file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                file.path.toLowerCase().includes(searchTerm.toLowerCase());

            if (!matchesSearch) return false;
            if (selectedCategory === "all") return true;
            if (selectedCategory === "directories") return file.is_dir;

            const categoryTypes = FILE_TYPE_CATEGORIES[selectedCategory];
            if (categoryTypes) {
                return !file.is_dir && categoryTypes.includes(file.fileType || "");
            }

            if (selectedCategory === "other") {
                const allKnown = Object.values(FILE_TYPE_CATEGORIES).flat();
                return !file.is_dir && !allKnown.includes(file.fileType || "");
            }

            return true;
        });

        return [...filtered].sort((a, b) => {
            let comparison = 0;
            if (sortField === "name") {
                comparison = a.name.localeCompare(b.name);
            } else if (sortField === "size") {
                comparison = (a.size || 0) - (b.size || 0);
            } else {
                comparison = (a.modified || 0) - (b.modified || 0);
            }
            return sortDirection === "asc" ? comparison : -comparison;
        });
    }, [files, searchTerm, selectedCategory, sortField, sortDirection]);

    const allFilteredSelected =
        filteredFiles.length > 0 && filteredFiles.every((file) => selectedFiles.has(file.id));

    const toggleSelectAll = () => {
        if (allFilteredSelected) {
            const next = new Set(selectedFiles);
            filteredFiles.forEach((f) => next.delete(f.id));
            setSelectedFiles(next);
        } else {
            const next = new Set(selectedFiles);
            filteredFiles.forEach((f) => next.add(f.id));
            setSelectedFiles(next);
        }
    };

    const toggleFileSelection = (fileId: string) => {
        const next = new Set(selectedFiles);
        if (next.has(fileId)) {
            next.delete(fileId);
        } else {
            next.add(fileId);
        }
        setSelectedFiles(next);
    };

    const getFileIcon = (file: FSItem) => {
        if (file.is_dir) {
            return {icon: Folder, badgeClass: "bg-sky-50 text-sky-600"};
        }
        const type = file.fileType || "";
        if (FILE_TYPE_CATEGORIES.images.includes(type)) {
            return {icon: ImageIcon, badgeClass: "bg-emerald-50 text-emerald-600"};
        }
        if (["audio", "mp3", "wav"].includes(type)) {
            return {icon: Music, badgeClass: "bg-purple-50 text-purple-600"};
        }
        if (["video", "mp4", "avi", "mov"].includes(type)) {
            return {icon: Video, badgeClass: "bg-pink-50 text-pink-600"};
        }
        if (FILE_TYPE_CATEGORIES.code.includes(type)) {
            return {icon: Code2, badgeClass: "bg-amber-50 text-amber-600"};
        }
        if (FILE_TYPE_CATEGORIES.archives.includes(type)) {
            return {icon: FileArchive, badgeClass: "bg-orange-50 text-orange-600"};
        }
        if (FILE_TYPE_CATEGORIES.data.includes(type)) {
            return {icon: FileSpreadsheet, badgeClass: "bg-teal-50 text-teal-600"};
        }
        if (type === "pdf") {
            return {icon: FileText, badgeClass: "bg-rose-50 text-rose-600"};
        }
        return {icon: FileText, badgeClass: "bg-indigo-50 text-indigo-600"};
    };

    return (
        <div className="space-y-6 mb-6 sm:mb-8">
            {/* Search, Filter, Sort & View Controls */}
            <Card className="bg-white/95 backdrop-blur-md border-indigo-100/80 rounded-2xl shadow-xs py-5">
                <CardContent className="space-y-4">
                    <div className="flex flex-col lg:flex-row gap-3">
                        <div className="flex-1 relative">
                            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"/>
                            <Input
                                type="text"
                                placeholder="Search files by name or path..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="!pl-10 !pr-9 !py-2.5 !h-10 !rounded-xl !shadow-none bg-slate-50/70 border-gray-200 text-gray-900 placeholder:text-gray-400 focus-visible:border-indigo-400 focus-visible:ring-indigo-100"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                                    aria-label="Clear search"
                                >
                                    <X className="w-4 h-4"/>
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                <SelectTrigger className="flex-1 sm:flex-none sm:w-[145px] h-10 rounded-xl bg-slate-50/70 border-gray-200 text-gray-700">
                                    <SelectValue placeholder="Category"/>
                                </SelectTrigger>
                                <SelectContent className="bg-white border-gray-200 text-gray-800">
                                    <SelectItem value="all">All Files</SelectItem>
                                    <SelectItem value="directories">Folders</SelectItem>
                                    <SelectItem value="images">Images</SelectItem>
                                    <SelectItem value="documents">Documents</SelectItem>
                                    <SelectItem value="media">Media</SelectItem>
                                    <SelectItem value="code">Code</SelectItem>
                                    <SelectItem value="archives">Archives</SelectItem>
                                    <SelectItem value="data">Data</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select value={sortField} onValueChange={(v) => setSortField(v as SortField)}>
                                <SelectTrigger className="flex-1 sm:flex-none sm:w-[135px] h-10 rounded-xl bg-slate-50/70 border-gray-200 text-gray-700">
                                    <SelectValue placeholder="Sort by"/>
                                </SelectTrigger>
                                <SelectContent className="bg-white border-gray-200 text-gray-800">
                                    <SelectItem value="modified">Modified</SelectItem>
                                    <SelectItem value="name">Name</SelectItem>
                                    <SelectItem value="size">Size</SelectItem>
                                </SelectContent>
                            </Select>

                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
                                className="h-10 w-10 rounded-xl border-gray-200 bg-slate-50/70 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                                title={`Sort ${sortDirection === "asc" ? "Ascending" : "Descending"}`}
                                aria-label="Toggle sort direction"
                            >
                                {sortDirection === "asc" ? <ArrowUp className="w-4 h-4"/> : <ArrowDown className="w-4 h-4"/>}
                            </Button>

                            <div className="inline-flex items-center rounded-xl border border-gray-200 bg-slate-50/70 p-1">
                                <button
                                    type="button"
                                    onClick={() => setViewMode("list")}
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                        viewMode === "list"
                                            ? "bg-white text-indigo-600 shadow-xs"
                                            : "text-gray-500 hover:text-gray-800"
                                    }`}
                                    title="List View"
                                    aria-label="List View"
                                >
                                    <List className="w-4 h-4"/>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode("grid")}
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                        viewMode === "grid"
                                            ? "bg-white text-indigo-600 shadow-xs"
                                            : "text-gray-500 hover:text-gray-800"
                                    }`}
                                    title="Grid View"
                                    aria-label="Grid View"
                                >
                                    <LayoutGrid className="w-4 h-4"/>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Bulk Selection Bar */}
                    {selectedFiles.size > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-xl">
                            <span className="text-indigo-900 font-medium text-sm">
                                <strong>{selectedFiles.size}</strong> {selectedFiles.size === 1 ? "item" : "items"} selected
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={onBulkDelete}
                                    disabled={isDeleting}
                                    className="rounded-lg cursor-pointer"
                                >
                                    <Trash2 className="w-4 h-4"/>
                                    Delete Selected
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedFiles(new Set())}
                                    className="text-gray-600 hover:text-gray-900 hover:bg-white/70 rounded-lg cursor-pointer"
                                >
                                    Clear Selection
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Files Table / Grid */}
            <Card className="bg-white/95 backdrop-blur-md border-indigo-100/80 rounded-2xl shadow-xs">
                <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <FolderOpen className="w-5 h-5"/>
                            </div>
                            <div>
                                <CardTitle className="text-lg sm:text-xl text-gray-900">Cloud Files & Assets</CardTitle>
                            </div>
                            <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border border-indigo-100">
                                {filteredFiles.length} {filteredFiles.length === 1 ? "item" : "items"}
                            </Badge>
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    {filteredFiles.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="w-14 h-14 bg-indigo-50 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <FolderOpen className="w-7 h-7"/>
                            </div>
                            <p className="text-gray-800 font-semibold text-base">
                                {searchTerm || selectedCategory !== "all"
                                    ? "No files match your current filters"
                                    : "Your cloud storage is empty"}
                            </p>
                            <p className="text-dark-200 text-sm mt-1">
                                {searchTerm || selectedCategory !== "all"
                                    ? "Try clearing your search query or switching categories."
                                    : "Uploaded resumes and assets will appear here."}
                            </p>
                        </div>
                    ) : viewMode === "list" ? (
                        <Table>
                            <TableHeader>
                                <TableRow className="border-gray-100 hover:bg-transparent">
                                    <TableHead className="w-12">
                                        <input
                                            type="checkbox"
                                            checked={allFilteredSelected}
                                            onChange={toggleSelectAll}
                                            aria-label="Select all visible files"
                                            className="!w-4 !h-4 !p-0 rounded border-gray-300 accent-indigo-600 cursor-pointer"
                                        />
                                    </TableHead>
                                    <TableHead className="text-dark-200 font-semibold">Name</TableHead>
                                    <TableHead className="text-dark-200 font-semibold hidden sm:table-cell">Size</TableHead>
                                    <TableHead className="text-dark-200 font-semibold hidden md:table-cell">Modified</TableHead>
                                    <TableHead className="text-dark-200 font-semibold text-right w-32">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredFiles.map((file) => {
                                    const {icon: Icon, badgeClass} = getFileIcon(file);
                                    const isSelected = selectedFiles.has(file.id);
                                    return (
                                        <TableRow
                                            key={file.id}
                                            className={`border-gray-100 transition-colors ${
                                                isSelected ? "bg-indigo-50/50 hover:bg-indigo-50/70" : "hover:bg-slate-50/80"
                                            }`}
                                        >
                                            <TableCell>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleFileSelection(file.id)}
                                                    aria-label={`Select ${file.name}`}
                                                    className="!w-4 !h-4 !p-0 rounded border-gray-300 accent-indigo-600 cursor-pointer"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${badgeClass}`}>
                                                        <Icon className="w-4 h-4"/>
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <p className="font-medium text-gray-900 truncate text-sm max-w-[240px] sm:max-w-[340px]">
                                                                {file.name}
                                                            </p>
                                                            {file.is_dir && (
                                                                <Badge variant="secondary" className="bg-sky-50 text-sky-700 text-[11px]">
                                                                    Folder
                                                                </Badge>
                                                            )}
                                                            {file.shared && (
                                                                <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 text-[11px]">
                                                                    Shared
                                                                </Badge>
                                                            )}
                                                            {file.version && file.version > 1 && (
                                                                <Badge variant="secondary" className="bg-badge-green text-badge-green-text text-[11px]">
                                                                    v{file.version}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-400 truncate max-w-[180px] sm:max-w-[380px]">
                                                            {file.path}
                                                        </p>
                                                        <p className="sm:hidden text-[11px] text-dark-200 mt-0.5">
                                                            {file.is_dir ? "Folder" : file.size ? formatFileSize(file.size) : "0 Bytes"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell className="hidden sm:table-cell text-dark-200 text-sm">
                                                {file.is_dir ? "—" : file.size ? formatFileSize(file.size) : "0 Bytes"}
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell text-dark-200 text-sm">
                                                {file.modified ? formatDate(file.modified) : "—"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => onPreview(file)}
                                                        className="h-8 w-8 p-0 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                                        title="Preview details"
                                                    >
                                                        <Eye className="w-4 h-4"/>
                                                    </Button>
                                                    {!file.is_dir && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => onDownload(file)}
                                                            className="h-8 w-8 p-0 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                                            title="Download file"
                                                        >
                                                            <Download className="w-4 h-4"/>
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => onDelete(file)}
                                                        className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="w-4 h-4"/>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredFiles.map((file) => {
                                const {icon: Icon, badgeClass} = getFileIcon(file);
                                const isSelected = selectedFiles.has(file.id);
                                return (
                                    <div
                                        key={file.id}
                                        className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-4 ${
                                            isSelected
                                                ? "border-indigo-300 bg-indigo-50/40 shadow-xs"
                                                : "border-gray-200/80 bg-white hover:border-indigo-200 hover:shadow-sm"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${badgeClass}`}>
                                                    <Icon className="w-5 h-5"/>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-gray-900 text-sm truncate" title={file.name}>
                                                        {file.name}
                                                    </p>
                                                    <p className="text-xs text-gray-400 truncate" title={file.path}>
                                                        {file.is_dir ? "Folder" : file.size ? formatFileSize(file.size) : "0 Bytes"}
                                                    </p>
                                                </div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleFileSelection(file.id)}
                                                aria-label={`Select ${file.name}`}
                                                className="!w-4 !h-4 !p-0 rounded border-gray-300 accent-indigo-600 cursor-pointer flex-shrink-0 mt-1"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs text-dark-200">
                                            <span className="truncate">{file.modified ? formatDate(file.modified) : "—"}</span>
                                            <div className="flex items-center gap-1 flex-shrink-0">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => onPreview(file)}
                                                    className="h-7 w-7 p-0 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                                    title="Preview"
                                                >
                                                    <Eye className="w-3.5 h-3.5"/>
                                                </Button>
                                                {!file.is_dir && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => onDownload(file)}
                                                        className="h-7 w-7 p-0 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                                        title="Download"
                                                    >
                                                        <Download className="w-3.5 h-3.5"/>
                                                    </Button>
                                                )}
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => onDelete(file)}
                                                    className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5"/>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};

export default FileManager;
