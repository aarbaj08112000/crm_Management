"use client";

import React, { useState } from 'react';
import { Bot, Play, Loader2, Download, Table, FileSpreadsheet, Copy, Check, Phone, Globe, MapPin, Star, CheckCircle2, Eye, EyeOff } from 'lucide-react';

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
    const [viewMode, setViewMode] = useState('preview');
    const [showToken, setShowToken] = useState(false);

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
        <div className="min-h-screen bg-gray-50 dark:bg-slate-900/50 p-6">
            <div className="w-full space-y-5">
                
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
                                    <div className="relative">
                                        <input
                                            type={showToken ? 'text' : 'password'}
                                            value={apifyToken}
                                            onChange={(e) => setApifyToken(e.target.value)}
                                            placeholder="apify_api_..."
                                            className="w-full p-3 pr-10 mb-4 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-violet-500 text-sm outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowToken(!showToken)}
                                            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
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
                                className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-sm cursor-pointer"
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
                    <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200/80 dark:border-slate-800 flex flex-col">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <div className="flex items-center gap-2.5">
                                <Table className="w-5 h-5 text-violet-600" />
                                <h2 className="text-base font-bold text-slate-800 dark:text-gray-100">
                                    Results Output
                                </h2>
                                {results && (
                                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                                        {results.length} ITEMS FOUND
                                    </span>
                                )}
                            </div>

                            {results && (
                                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('preview')}
                                        className={`px-3 py-1 rounded-md transition cursor-pointer ${viewMode === 'preview' ? 'bg-white dark:bg-slate-900 text-violet-700 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        PREVIEW
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('json')}
                                        className={`px-3 py-1 rounded-md transition cursor-pointer ${viewMode === 'json' ? 'bg-white dark:bg-slate-900 text-violet-700 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        &lt;&gt; RAW JSON
                                    </button>
                                </div>
                            )}
                        </div>

                        {results && (
                            <div className="flex flex-wrap items-center gap-2.5 mb-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                                <input
                                    type="text"
                                    value={contactTag}
                                    onChange={(e) => setContactTag(e.target.value)}
                                    placeholder="Tag (e.g. Pune Manufacturing)"
                                    className="flex-1 min-w-[160px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 outline-none"
                                />
                                <select
                                    value={selectedUser}
                                    onChange={(e) => setSelectedUser(e.target.value)}
                                    className="min-w-[150px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 outline-none"
                                >
                                    <option value="">-- Assign to --</option>
                                    {users.map(u => (
                                        <option key={u.user_id} value={u.user_id}>{u.user_name || u.name}</option>
                                    ))}
                                </select>
                                <button
                                    onClick={handleGenerateContacts}
                                    disabled={generating || !selectedUser}
                                    className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
                                >
                                    {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                                    Generate Contacts
                                </button>
                            </div>
                        )}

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
                            viewMode === 'preview' ? (
                                <>
                                    <div className="max-h-[478px] overflow-y-auto space-y-3 pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full">
                                        {results.map((item, idx) => {
                                            const title = item.title || item.name || item.companyName || `Record #${idx + 1}`;
                                            const category = item.categoryName || item.category || (Array.isArray(item.categories) ? item.categories[0] : '');
                                            const rating = item.totalScore || item.rating;
                                            const reviews = item.reviewsCount || item.reviews;
                                            const phone = item.phone || item.phoneUnformatted || item.mobile || '';
                                            const website = item.website || item.url || '';
                                            const address = item.address || item.street || [item.city, item.state].filter(Boolean).join(', ');
                                            return (
                                                <div key={idx} className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 transition shadow-xs">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0" />
                                                            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{title}</h3>
                                                        </div>
                                                        <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                                                            #{String(idx + 1).padStart(2, '0')}
                                                        </span>
                                                    </div>
                                                    {(category || rating) && (
                                                        <div className="flex flex-wrap items-center gap-2 mt-2 pl-6">
                                                            {category && (
                                                                <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 text-[10px] font-bold uppercase tracking-wider">
                                                                    {category}
                                                                </span>
                                                            )}
                                                            {rating && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-semibold">
                                                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                                                    {rating}{reviews ? ` (${reviews} reviews)` : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2.5 pl-6 text-xs text-slate-600 dark:text-slate-300">
                                                        {phone && (
                                                            <span className="flex items-center gap-1.5 truncate">
                                                                <Phone className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                                                                {phone}
                                                            </span>
                                                        )}
                                                        {website && (
                                                            <a href={website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-violet-600 hover:underline truncate">
                                                                <Globe className="w-3.5 h-3.5 shrink-0" />
                                                                {website}
                                                            </a>
                                                        )}
                                                    </div>
                                                    {address && (
                                                        <p className="flex items-start gap-1.5 mt-1.5 pl-6 text-xs text-slate-500 dark:text-slate-400">
                                                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                                            <span>{address}</span>
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                                        <span>Showing all {results.length} scraped records</span>
                                        <span className="font-medium text-violet-600">{results.length} ready for import</span>
                                    </div>
                                </>
                            ) : (
                                <div className="relative overflow-auto max-h-[478px] rounded-xl border border-gray-200 dark:border-slate-700">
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
                            )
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
