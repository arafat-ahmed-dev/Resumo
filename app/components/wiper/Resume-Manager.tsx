"use client"

import {useEffect, useMemo, useState} from "react";
import {Link} from "react-router";
import {ExternalLink, FileCheck2, Search, Trash2, X} from "lucide-react";
import {Input} from "~/components/ui/input";
import {Button} from "~/components/ui/button";
import {Card, CardContent, CardHeader, CardTitle} from "~/components/ui/card";
import {Badge} from "~/components/ui/badge";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "~/components/ui/table";

interface ResumeManagerProps {
    resumes: Resume[];
    onDeleteResume: (resume: Resume) => void;
    onBulkDeleteResumes: (resumes: Resume[]) => void;
    isDeleting: boolean;
}

const ResumeManager = ({
    resumes,
    onDeleteResume,
    onBulkDeleteResumes,
    isDeleting,
}: ResumeManagerProps) => {
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        const validKeys = new Set(resumes.map((resume) => resume.kvKey || resume.id));
        setSelectedIds((prev) => {
            const next = new Set([...prev].filter((key) => validKeys.has(key)));
            return next.size === prev.size ? prev : next;
        });
    }, [resumes]);

    const filteredResumes = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        if (!query) return resumes;
        return resumes.filter((resume) => {
            const company = (resume.companyName || "").toLowerCase();
            const title = (resume.jobTitle || "").toLowerCase();
            const id = (resume.id || "").toLowerCase();
            return company.includes(query) || title.includes(query) || id.includes(query);
        });
    }, [resumes, searchTerm]);

    const getResumeKey = (resume: Resume) => resume.kvKey || resume.id;

    const allFilteredSelected =
        filteredResumes.length > 0 &&
        filteredResumes.every((resume) => selectedIds.has(getResumeKey(resume)));

    const toggleSelectAll = () => {
        const next = new Set(selectedIds);
        if (allFilteredSelected) {
            filteredResumes.forEach((r) => next.delete(getResumeKey(r)));
        } else {
            filteredResumes.forEach((r) => next.add(getResumeKey(r)));
        }
        setSelectedIds(next);
    };

    const toggleSelection = (key: string) => {
        const next = new Set(selectedIds);
        if (next.has(key)) {
            next.delete(key);
        } else {
            next.add(key);
        }
        setSelectedIds(next);
    };

    const handleBulkDeleteClick = () => {
        const targets = resumes.filter((r) => selectedIds.has(getResumeKey(r)));
        if (targets.length > 0) {
            onBulkDeleteResumes(targets);
            setSelectedIds(new Set());
        }
    };

    const getScoreBadgeClass = (score: number) => {
        if (score >= 70) return "bg-badge-green text-badge-green-text";
        if (score >= 50) return "bg-badge-yellow text-badge-yellow-text";
        return "bg-badge-red text-badge-red-text";
    };

    return (
        <Card className="bg-white/95 backdrop-blur-md border-indigo-100/80 rounded-2xl shadow-xs mb-6 sm:mb-8">
            <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FileCheck2 className="w-5 h-5"/>
                        </div>
                        <CardTitle className="text-lg sm:text-xl text-gray-900">Resume Review Cards</CardTitle>
                        <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {filteredResumes.length} {filteredResumes.length === 1 ? "card" : "cards"}
                        </Badge>
                    </div>

                    <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"/>
                        <Input
                            type="text"
                            placeholder="Search company, role, or ID..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="!pl-10 !pr-9 !py-2 !h-9 !rounded-xl !shadow-none bg-slate-50/70 border-gray-200 text-gray-900 placeholder:text-gray-400 text-sm"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                                aria-label="Clear resume search"
                            >
                                <X className="w-4 h-4"/>
                            </button>
                        )}
                    </div>
                </div>

                {selectedIds.size > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 mt-3 bg-indigo-50/80 border border-indigo-200 rounded-xl">
                        <span className="text-indigo-900 font-medium text-sm">
                            <strong>{selectedIds.size}</strong> resume {selectedIds.size === 1 ? "card" : "cards"} selected
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={handleBulkDeleteClick}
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
                                onClick={() => setSelectedIds(new Set())}
                                className="text-gray-600 hover:text-gray-900 hover:bg-white/70 rounded-lg cursor-pointer"
                            >
                                Clear Selection
                            </Button>
                        </div>
                    </div>
                )}
            </CardHeader>

            <CardContent>
                {filteredResumes.length === 0 ? (
                    <div className="text-center py-10">
                        <div className="w-12 h-12 bg-indigo-50 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
                            <FileCheck2 className="w-6 h-6"/>
                        </div>
                        <p className="text-gray-800 font-semibold text-sm sm:text-base">
                            {searchTerm ? "No resume cards match your search" : "No resume review cards found"}
                        </p>
                        <p className="text-dark-200 text-xs sm:text-sm mt-1">
                            {searchTerm
                                ? "Try a different company name, job title, or ID."
                                : "Analyzed resumes saved in Puter KV will appear here."}
                        </p>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow className="border-gray-100 hover:bg-transparent">
                                <TableHead className="w-12">
                                    <input
                                        type="checkbox"
                                        checked={allFilteredSelected}
                                        onChange={toggleSelectAll}
                                        aria-label="Select all visible resume cards"
                                        className="!w-4 !h-4 !p-0 rounded border-gray-300 accent-indigo-600 cursor-pointer"
                                    />
                                </TableHead>
                                <TableHead className="text-dark-200 font-semibold">Company & Role</TableHead>
                                <TableHead className="text-dark-200 font-semibold hidden sm:table-cell">Score</TableHead>
                                <TableHead className="text-dark-200 font-semibold hidden md:table-cell">Record ID</TableHead>
                                <TableHead className="text-dark-200 font-semibold text-right w-28">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredResumes.map((resume) => {
                                const key = getResumeKey(resume);
                                const isSelected = selectedIds.has(key);
                                const score = resume.feedback?.overallScore ?? 0;

                                return (
                                    <TableRow
                                        key={key}
                                        className={`border-gray-100 transition-colors ${
                                            isSelected ? "bg-indigo-50/50 hover:bg-indigo-50/70" : "hover:bg-slate-50/80"
                                        }`}
                                    >
                                        <TableCell>
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelection(key)}
                                                aria-label={`Select ${resume.companyName || resume.id}`}
                                                className="!w-4 !h-4 !p-0 rounded border-gray-300 accent-indigo-600 cursor-pointer"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <div className="min-w-0 space-y-1">
                                                <p className="font-semibold text-gray-900 text-sm truncate max-w-[180px] sm:max-w-[300px]">
                                                    {resume.companyName || "Untitled Company"}
                                                </p>
                                                <p className="text-xs text-dark-200 truncate max-w-[180px] sm:max-w-[300px]">
                                                    {resume.jobTitle || "Resume Review"}
                                                </p>
                                                <div className="sm:hidden pt-0.5">
                                                    <Badge variant="secondary" className={`font-semibold text-[11px] ${getScoreBadgeClass(score)}`}>
                                                        {score}/100
                                                    </Badge>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden sm:table-cell">
                                            <Badge variant="secondary" className={`font-semibold ${getScoreBadgeClass(score)}`}>
                                                {score}/100
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell text-xs text-gray-400 font-mono truncate max-w-[180px]">
                                            {resume.id}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    to={`/resume/${resume.id}`}
                                                    state={{secret: resume.jobTitle}}
                                                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                    title="Open resume review"
                                                >
                                                    <ExternalLink className="w-4 h-4"/>
                                                </Link>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => onDeleteResume(resume)}
                                                    className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                    title="Delete resume card"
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
                )}
            </CardContent>
        </Card>
    );
};

export default ResumeManager;
