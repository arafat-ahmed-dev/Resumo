"use client"

import {useState} from "react";
import {AlertTriangle, Loader2, Trash2} from "lucide-react";

interface DangerZoneProps {
    files: FSItem[];
    hasResumes: boolean;
    formatFileSize: (bytes: number) => string;
    onWipeAll: () => void;
    isWiping: boolean;
}

const DangerZone = ({files, hasResumes, formatFileSize, onWipeAll, isWiping}: DangerZoneProps) => {
    const [showWipeConfirmation, setShowWipeConfirmation] = useState(false);
    const [wipeConfirmText, setWipeConfirmText] = useState("");

    const totalSize = files.reduce((total, file) => total + (file.size || 0), 0);

    const handleWipeConfirm = () => {
        if (wipeConfirmText === "DELETE ALL MY DATA") {
            onWipeAll();
            setShowWipeConfirmation(false);
            setWipeConfirmText("");
        }
    };

    return (
        <>
            <div className="bg-white/95 backdrop-blur-md border border-rose-200 rounded-2xl shadow-xs p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                                <AlertTriangle className="w-5 h-5"/>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Danger Zone</h3>
                                <p className="text-xs text-rose-600 font-medium">Irreversible workspace reset</p>
                            </div>
                        </div>

                        <p className="text-sm text-dark-200 max-w-2xl">
                            Permanently delete all <strong>{files.length}</strong> cloud{" "}
                            {files.length === 1 ? "item" : "items"} ({formatFileSize(totalSize)}), flush key-value
                            resume records, and clear version history.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowWipeConfirmation(true)}
                        disabled={isWiping || (files.length === 0 && !hasResumes)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 disabled:cursor-not-allowed text-white px-5 py-2.5 text-sm font-semibold transition-colors shadow-xs cursor-pointer flex-shrink-0"
                    >
                        {isWiping ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin"/>
                                Wiping Data...
                            </>
                        ) : (
                            <>
                                <Trash2 className="w-4 h-4"/>
                                Wipe All Data
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Wipe Confirmation Modal */}
            {showWipeConfirmation && (
                <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white border border-rose-100 rounded-2xl shadow-2xl p-6 w-full max-w-md">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-11 h-11 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                                <AlertTriangle className="w-6 h-6"/>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Confirm Full Data Wipe</h3>
                                <p className="text-rose-600 text-sm">This action cannot be undone</p>
                            </div>
                        </div>

                        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-4 mb-4">
                            <p className="text-rose-900 text-sm font-medium mb-2">
                                You are about to permanently delete:
                            </p>
                            <ul className="text-rose-700 text-xs sm:text-sm space-y-1">
                                <li>• {files.length} files and folders</li>
                                <li>• {formatFileSize(totalSize)} of cloud storage</li>
                                <li>• All resume analysis key-value records</li>
                                <li>• All file versions and sharing permissions</li>
                            </ul>
                        </div>

                        <div className="mb-5">
                            <label className="block text-dark-200 text-sm font-medium mb-2">
                                Type <span className="font-bold text-rose-600">DELETE ALL MY DATA</span> to confirm:
                            </label>
                            <input
                                type="text"
                                value={wipeConfirmText}
                                onChange={(e) => setWipeConfirmText(e.target.value)}
                                className="!w-full !py-2.5 !px-3.5 !rounded-xl !shadow-none bg-slate-50 border border-gray-300 text-gray-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-100 text-sm"
                                placeholder="DELETE ALL MY DATA"
                            />
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowWipeConfirmation(false);
                                    setWipeConfirmText("");
                                }}
                                className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors text-sm font-medium cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleWipeConfirm}
                                disabled={wipeConfirmText !== "DELETE ALL MY DATA"}
                                className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 disabled:cursor-not-allowed text-white rounded-xl transition-colors font-semibold text-sm cursor-pointer"
                            >
                                Wipe All Data
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default DangerZone;
