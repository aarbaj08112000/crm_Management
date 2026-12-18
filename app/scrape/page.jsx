"use client";

import React, { useState } from 'react';
import { Bot, Play, Loader2, Download, Table, FileSpreadsheet, Copy, Check } from 'lucide-react';

export default function ScrapePage() {
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState(null);
    const [error, setError] = useState('');
    const [inputParams, setInputParams] = useState(
        '{\n  "searchStringsArray": [\n    "industrial manufacturing companies in Pune",\n    "manufacturing plants in Pune"\n  ],\n  "maxCrawledPlacesPerSearch": 20,\n  "language": "en",\n  "countryCode": "in",\n  "pageLength": 1\n}'
    );
    const [copied, setCopied] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [generateMessage, setGenerateMessage] = useState('');
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState('');
    const [contactTag, setContactTag] = useState('');
    const [engine, setEngine] = useState('apify');
    const [apifyToken, setApifyToken] = useState('');

    React.useEffect(() => {
        fetch('/api/users')
            .then(res => res.json())
            .then(data => {
                setUsers(Array.isArray(data) ? data : (data.users || []));
            })
            .catch(console.error);
    }, []);

    const handleScrape = async () => {
        setLoading(true);
        setError('');
        setResults(null);
        
        let parsedInput = {};
        try {
            parsedInput = JSON.parse(inputParams);
        } catch (e) {
            setError('Invalid JSON input parameters.');
            setLoading(false);
            return;
        }

        try {
            const response = await fetch('/api/scrape', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ input: parsedInput, engine, apifyToken }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Failed to run scraper');
            }

            setResults(data.data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        if (results) {
            navigator.clipboard.writeText(JSON.stringify(results, null, 2));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleGenerateContacts = async () => {
        if (!results || results.length === 0) return;
        setGenerating(true);
        setGenerateMessage('');
        try {
            const response = await fetch('/api/contacts/bulk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ results, assignedTo: selectedUser, tag: contactTag })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Failed to generate contacts');
            }
            setGenerateMessage(`Successfully generated ${data.insertedCount} new contacts!`);
        } catch (err) {
            setGenerateMessage(`Error: ${err.message}`);
        } finally {
            setGenerating(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-slate-900/50 p-8">
            <div className="max-w-6xl mx-auto space-y-6">
                
                {/* Header Section */}
                <div className="flex flex-wrap items-center justify-between gap-4 px-1">
                    <div>
                        <p className="text-[11px] font-bold tracking-wider uppercase text-violet-600 dark:text-violet-400 mb-1">
                            SYSTEM / AI LEAD SCRAPER
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-gray-100 flex items-center gap-2.5">
                            AI Lead Scraper
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-gray-400 mt-1">
                            Configure and run your Apify automation task, preview extracted leads, and import them into Campaign Contacts.
                        </p>
                    </div>
                    <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-right">
                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {Array.isArray(results) && results.length > 0 ? `${results.length} Items Ready` : 'Ready to Scrape'}
                        </p>
                        <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400/90">
                            {engine === 'apify' ? 'Apify Cloud Connected' : 'Playwright Local Ready'}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Controls Section */}
                    <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200/80 dark:border-slate-800 h-fit">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-base font-bold text-slate-800 dark:text-gray-100">Configuration</h2>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200">
                                {engine === 'apify' ? 'APIFY' : 'LOCAL'}
                            </span>
                        </div>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Scraper Engine
                                </label>
                                <select
                                    value={engine}
                                    onChange={(e) => setEngine(e.target.value)}
                                    className="w-full p-3 mb-4 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm outline-none"
                                >
                                    <option value="apify">Apify (Cloud)</option>
                                    <option value="playwright">Playwright (Free Local)</option>
                                </select>
                            </div>
                            
                            {engine === 'apify' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Apify API Token (Optional if set in .env)
                                    </label>
                                    <input
                                        type="password"
                                        value={apifyToken}
                                        onChange={(e) => setApifyToken(e.target.value)}
                                        placeholder="apify_api_..."
                                        className="w-full p-3 mb-4 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm outline-none"
                                    />
                                </div>
                            )}
                            
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Input Parameters (JSON)
                                </label>
                                <textarea
                                    value={inputParams}
                                    onChange={(e) => setInputParams(e.target.value)}
                                    className="w-full h-48 p-3 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-gray-900 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm resize-none"
                                    placeholder='{"keyword": "marketing agencies"}'
                                />
                            </div>

                            <button
                                onClick={handleScrape}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Running Scraper...
                                    </>
                                ) : (
                                    <>
                                        <Play className="w-5 h-5" />
                                        Start Scraping
                                    </>
                                )}
                            </button>

                            {error && (
                                <div className="p-4 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                                    {error}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Results Section */}
                    <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-slate-800 min-h-[500px]">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                                <Table className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                                Results Output
                            </h2>
                            <div className="flex items-center gap-3">
                                {results && (
                                    <>
                                        <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-medium">
                                            {results.length} items found
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="text"
                                                value={contactTag}
                                                onChange={(e) => setContactTag(e.target.value)}
                                                placeholder="Tag (e.g. Inventory)"
                                                className="border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 rounded-lg px-3 py-2 w-40 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                            />
                                            <select 
                                                value={selectedUser} 
                                                onChange={(e) => setSelectedUser(e.target.value)}
                                                className="border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                            >
                                                <option value="">-- Assign to --</option>
                                                {users.map(u => (
                                                    <option key={u.user_id} value={u.user_id}>{u.user_name || u.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <button 
                                            onClick={handleGenerateContacts}
                                            disabled={generating || !selectedUser}
                                            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-70"
                                        >
                                            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                                            Generate Contacts
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {generateMessage && (
                            <div className={`p-4 mb-4 rounded-xl text-sm border ${generateMessage.includes('Error') ? 'bg-red-50 text-red-700 border-red-100' : 'bg-green-50 text-green-700 border-green-100'}`}>
                                {generateMessage}
                            </div>
                        )}

                        {!results && !loading && (
                            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                                <FileSpreadsheet className="w-16 h-16 mb-4 opacity-20" />
                                <p>No results yet. Start a scrape to see data here.</p>
                            </div>
                        )}

                        {loading && (
                            <div className="flex flex-col items-center justify-center h-64 text-blue-500">
                                <Loader2 className="w-12 h-12 animate-spin mb-4" />
                                <p className="text-gray-500 font-medium animate-pulse">Extracting leads from Apify...</p>
                            </div>
                        )}

                        {results && results.length > 0 && (
                            <div className="relative overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
                                <button
                                    onClick={handleCopy}
                                    className="absolute top-4 right-4 p-2 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-400 transition-colors z-10"
                                    title="Copy output"
                                >
                                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                </button>
                                <pre className="p-4 pt-12 text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-slate-800 font-mono">
                                    {JSON.stringify(results, null, 2)}
                                </pre>
                            </div>
                        )}

                        {results && results.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                                <p>Scrape completed but no items were returned.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
