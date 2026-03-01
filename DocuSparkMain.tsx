
"use client"

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Save, X, MousePointer2, PlusCircle, Loader2, Sparkles, 
  Image as ImageIcon, Trash2, BrainCircuit, Database, Info, ChevronLeft, ChevronRight, 
  CheckCircle2, Check, ArrowRight, Folder, Layers, MessageSquareQuote, Maximize2, Edit2
} from 'lucide-react';
import { useStore } from '@/app/lib/store';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogHeader, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  useUser, useFirestore, useDoc, useCollection, useMemoFirebase,
  updateDocumentNonBlocking, addDocumentNonBlocking, deleteDocumentNonBlocking 
} from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { generateFlashcards } from '@/ai/flows/generate-flashcards-flow';
import { formatDistanceToNow } from 'date-fns';

// --- HIGHLIGHT OVERLAY COMPONENT ---
export const HighlightOverlay = ({ content, searchQuery = '', onAddExplanation }: any) => {
  const { user } = useUser();
  const db = useFirestore();

  const explanationsQuery = useMemoFirebase(() => {
    if (!user || !db) return null;
    return collection(db, 'users', user.uid, 'explanations');
  }, [user, db]);

  const { data: explanations } = useCollection(explanationsQuery);

  const groupedExplanations = useMemo(() => {
    if (!explanations) return {};
    return explanations.reduce((acc: any, exp: any) => {
      const term = exp.term.trim().toLowerCase();
      if (!acc[term]) acc[term] = [];
      acc[term].push(exp);
      return acc;
    }, {});
  }, [explanations]);

  const phrases = useMemo(() => {
    return Object.keys(groupedExplanations).sort((a, b) => b.length - a.length);
  }, [groupedExplanations]);

  const renderContent = () => {
    const searchLower = searchQuery.toLowerCase().trim();
    const matchItems = [...phrases];
    if (searchLower && !phrases.includes(searchLower)) matchItems.push(searchLower);
    if (matchItems.length === 0) return content;

    const pattern = matchItems
      .filter(p => p.length > 0)
      .map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    
    if (!pattern) return content;

    const regex = new RegExp(`(${pattern})`, 'giu');
    const parts = content.split(regex);

    return parts.map((part, i) => {
      if (!part) return null;
      const partLower = part.toLowerCase();
      const isSearchMatch = searchLower && partLower === searchLower;
      const explanationKey = phrases.find(p => p === partLower);
      
      if (explanationKey) {
        const phraseExplanations = groupedExplanations[explanationKey];
        const hasImage = phraseExplanations.some((exp: any) => !!exp.imageUrl);
        return (
          <Popover key={i}>
            <PopoverTrigger asChild>
              <span className={cn(
                "highlight-active px-0.5 rounded-sm transition-all relative",
                isSearchMatch && "search-highlight",
                hasImage && "border-b-primary/50"
              )}>
                {part}
                {hasImage && <ImageIcon className="inline-block w-2.5 h-2.5 ml-0.5 mb-1 opacity-40 text-primary" />}
              </span>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0 overflow-hidden shadow-2xl border-accent/20 z-50">
              <div className="bg-primary p-3 text-white flex items-center gap-2">
                <Info className="w-4 h-4" />
                <h4 className="font-semibold capitalize text-sm">{part}</h4>
              </div>
              <div className="p-4 space-y-4 max-h-[450px] overflow-y-auto bg-white">
                {phraseExplanations.map((exp: any, idx: number) => (
                  <div key={exp.id} className={cn("space-y-3 pb-4", idx < phraseExplanations.length - 1 && "border-b border-muted")}>
                    <p className="text-sm text-muted-foreground leading-relaxed italic">"{exp.explanationText}"</p>
                    {exp.imageUrl && (
                      <Dialog>
                        <DialogTrigger asChild>
                          <div className="group relative w-full aspect-video rounded-lg overflow-hidden bg-muted border border-border shadow-sm cursor-zoom-in">
                            <img src={exp.imageUrl} alt={exp.term} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Maximize2 className="w-6 h-6 text-white drop-shadow-md" />
                            </div>
                          </div>
                        </DialogTrigger>
                        <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 overflow-hidden border-none bg-black/90">
                          <VisuallyHidden><DialogTitle>Expanded View</DialogTitle></VisuallyHidden>
                          <img src={exp.imageUrl} alt={exp.term} className="w-full h-full object-contain max-h-[90vh]" />
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                ))}
                <div className="pt-2">
                  <Button variant="ghost" size="sm" className="w-full justify-start text-xs text-primary hover:bg-secondary font-semibold" onClick={() => onAddExplanation(part)}>
                    <PlusCircle className="w-3 h-3 mr-2" /> Add Another Explanation
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        );
      }
      return isSearchMatch ? <span key={i} className="search-highlight px-0.5 rounded-sm">{part}</span> : part;
    });
  };

  return <div className="note-content-area whitespace-pre-wrap select-text">{renderContent()}</div>;
};

// --- FLASHCARD DIALOG COMPONENT ---
export const FlashcardDialog = ({ note, open, onOpenChange }: any) => {
  const { user } = useUser();
  const db = useFirestore();
  const [isGenerating, setIsGenerating] = useState(false);
  const [cards, setCards] = useState<any[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const handleGenerate = async () => {
    if (!note) return;
    setIsGenerating(true);
    try {
      const result = await generateFlashcards({ noteTitle: note.title, noteContent: note.content });
      setCards(result.flashcards);
      setSelectedIndices(new Set(result.flashcards.map((_, i) => i)));
      setCurrentIndex(0);
      setShowAnswer(false);
    } catch (error) {
      toast({ variant: "destructive", title: "Generation Failed" });
    } finally { setIsGenerating(false); }
  };

  const handleSave = () => {
    if (!user || !db || !note || selectedIndices.size === 0) return;
    const col = collection(db, 'users', user.uid, 'flashcards');
    cards.filter((_, i) => selectedIndices.has(i)).forEach(card => {
      const id = doc(col).id;
      addDocumentNonBlocking(col, {
        id, question: card.question, answer: card.answer, noteId: note.id,
        folderId: note.folderId, userId: user.uid, nextReview: new Date().toISOString(),
        createdAt: new Date().toISOString()
      });
    });
    toast({ title: "Flashcards Saved" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-slate-50">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <BrainCircuit className="w-6 h-6 text-primary" />
            <DialogTitle>Study Flashcards</DialogTitle>
          </div>
        </DialogHeader>
        <div className="py-8 flex flex-col items-center justify-center min-h-[400px]">
          {isGenerating ? (
            <Loader2 className="w-12 h-12 animate-spin text-primary opacity-40" />
          ) : cards.length > 0 ? (
            <div className="w-full space-y-6">
              <div className="relative perspective-1000 w-full max-w-md mx-auto aspect-[4/3] cursor-pointer" onClick={() => setShowAnswer(!showAnswer)}>
                <div className={cn("relative w-full h-full transition-transform duration-700 transform-style-3d shadow-xl rounded-2xl", showAnswer ? "rotate-y-180" : "")}>
                  <div className="absolute inset-0 backface-hidden bg-white rounded-2xl flex items-center justify-center p-8 text-center border">
                    <p className="text-lg font-medium">{cards[currentIndex].question}</p>
                  </div>
                  <div className="absolute inset-0 backface-hidden rotate-y-180 bg-primary rounded-2xl flex items-center justify-center p-8 text-center text-white">
                    <p className="text-lg font-medium">{cards[currentIndex].answer}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between px-10">
                <Button variant="ghost" size="icon" onClick={() => { setCurrentIndex(Math.max(0, currentIndex - 1)); setShowAnswer(false); }} disabled={currentIndex === 0}><ChevronLeft /></Button>
                <span className="text-xs font-bold text-slate-400">{currentIndex + 1} / {cards.length}</span>
                <Button variant="ghost" size="icon" onClick={() => { setCurrentIndex(Math.min(cards.length - 1, currentIndex + 1)); setShowAnswer(false); }} disabled={currentIndex === cards.length - 1}><ChevronRight /></Button>
              </div>
            </div>
          ) : (
            <Button onClick={handleGenerate}>Generate Study Cards</Button>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {cards.length > 0 && <Button onClick={handleSave}>Save Selected</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// --- NOTE EDITOR COMPONENT ---
export const NoteEditor = () => {
  const { activeNoteId, activeNoteFolderId, setActiveNote } = useStore();
  const { user } = useUser();
  const db = useFirestore();
  
  const noteRef = useMemoFirebase(() => {
    if (!user || !db || !activeNoteId || !activeNoteFolderId) return null;
    return doc(db, 'users', user.uid, 'folders', activeNoteFolderId, 'notes', activeNoteId);
  }, [user, db, activeNoteId, activeNoteFolderId]);

  const { data: activeNote, isLoading } = useDoc(noteRef);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [isFlashcardOpen, setIsFlashcardOpen] = useState(false);
  const [linkingState, setLinkingState] = useState<{ phrase: string; mode: 'idle' | 'linking'; imageUrl?: string }>({ phrase: '', mode: 'idle' });

  useEffect(() => { if (activeNote) setEditContent(activeNote.content); }, [activeNote]);

  const handleSave = () => {
    if (noteRef) {
      updateDocumentNonBlocking(noteRef, { content: editContent, updatedAt: new Date().toISOString() });
      setIsEditing(false);
      toast({ title: "Note Saved" });
    }
  };

  const startLinking = (phrase: string) => {
    setLinkingState({ phrase: phrase.trim(), mode: 'linking' });
    toast({ title: "Linking Mode Active", description: `Select text for "${phrase}"` });
  };

  const handleSelection = () => {
    const selection = window.getSelection();
    if (!selection || !selection.toString().trim() || linkingState.mode !== 'linking') return;
    if (!user || !db) return;
    const col = collection(db, 'users', user.uid, 'explanations');
    addDocumentNonBlocking(col, {
      id: doc(col).id, term: linkingState.phrase, explanationText: selection.toString().trim(),
      imageUrl: linkingState.imageUrl || null, userId: user.uid, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    });
    setLinkingState({ phrase: '', mode: 'idle' });
    toast({ title: "Explanation Added" });
    selection.removeAllRanges();
  };

  if (isLoading) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary/20" /></div>;
  if (!activeNote) return <div className="h-full flex flex-col items-center justify-center text-center p-10"><Sparkles className="w-12 h-12 text-primary/20" /><h3 className="text-xl font-bold mt-4">Select a note to begin</h3></div>;

  return (
    <div className="flex flex-col h-full bg-background" onMouseUp={handleSelection}>
      <div className="flex items-center justify-between p-4 border-b bg-white gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-primary truncate">{activeNote.title}</h2>
          <p className="text-[9px] text-muted-foreground uppercase font-black">Updated: {new Date(activeNote.updatedAt).toLocaleDateString()}</p>
        </div>
        <div className="flex items-center gap-3">
          {!isEditing && <Button variant="outline" size="sm" onClick={() => setIsFlashcardOpen(true)}><BrainCircuit className="w-4 h-4 mr-2" /> Flashcards</Button>}
          {isEditing ? (
            <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>Cancel</Button><Button size="sm" onClick={handleSave}><Save className="w-4 h-4 mr-2" /> Save</Button></div>
          ) : (
            <Button size="sm" className="bg-accent" onClick={() => setIsEditing(true)}>Edit</Button>
          )}
        </div>
      </div>
      {linkingState.mode === 'linking' && <div className="bg-accent/10 border-b p-3 flex items-center justify-between"><span className="text-xs font-bold text-accent">Select explanation for "{linkingState.phrase}"</span><Button variant="ghost" size="sm" onClick={() => setLinkingState({ phrase: '', mode: 'idle' })}>Cancel</Button></div>}
      <div className="flex-1 overflow-y-auto p-4 sm:p-10">
        <div className="max-w-4xl mx-auto bg-white p-6 sm:p-12 rounded-xl shadow-sm border min-h-full">
          {isEditing ? <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[500px] text-lg border-none focus-visible:ring-0 p-0 resize-none" autoFocus /> : <HighlightOverlay content={activeNote.content} onAddExplanation={startLinking} />}
        </div>
      </div>
      <FlashcardDialog open={isFlashcardOpen} onOpenChange={setIsFlashcardOpen} note={activeNote} />
    </div>
  );
};

// --- HUB COMPONENTS ---
export const ExplanationsTab = () => {
  const { user } = useUser();
  const db = useFirestore();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  const query = useMemoFirebase(() => user && db ? collection(db, 'users', user.uid, 'explanations') : null, [user, db]);
  const { data: list } = useCollection(query);

  const filtered = (list || []).filter(e => e.term.toLowerCase().includes(search.toLowerCase())).sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleSave = (id: string) => {
    if (user && db) {
      updateDocumentNonBlocking(doc(db, 'users', user.uid, 'explanations', id), { explanationText: editVal, updatedAt: new Date().toISOString() });
      setEditingId(null);
    }
  };

  return (
    <div className="h-full flex flex-col p-6 space-y-6">
      <div className="flex items-end justify-between"><h1 className="text-2xl font-bold text-primary flex items-center gap-2"><Database /> Explanation Hub</h1><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="w-64" /></div>
      <ScrollArea className="flex-1 rounded-xl border bg-white/30 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(item => (
            <Card key={item.id} className="shadow-sm border-none bg-white group">
              <CardHeader className="pb-3 bg-secondary/20 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base font-bold text-primary truncate capitalize">{item.term}</CardTitle>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-primary" onClick={() => { setEditingId(item.id); setEditVal(item.explanationText); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => user && deleteDocumentNonBlocking(doc(db, 'users', user.uid, 'explanations', item.id))}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {editingId === item.id ? (
                  <div className="space-y-2">
                    <Textarea value={editVal} onChange={e => setEditVal(e.target.value)} className="text-sm h-24" />
                    <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button><Button size="sm" onClick={() => handleSave(item.id)}>Save</Button></div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic border-l-2 border-accent/20 pl-3">"{item.explanationText}"</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

export const FlashcardsTab = () => {
  const { user } = useUser();
  const db = useFirestore();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQ, setEditQ] = useState('');
  const [editA, setEditA] = useState('');

  const query = useMemoFirebase(() => user && db ? collection(db, 'users', user.uid, 'flashcards') : null, [user, db]);
  const { data: list } = useCollection(query);

  const filtered = (list || []).filter(c => c.question.toLowerCase().includes(search.toLowerCase())).sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleSave = (id: string) => {
    if (user && db) {
      updateDocumentNonBlocking(doc(db, 'users', user.uid, 'flashcards', id), { question: editQ, answer: editA, updatedAt: new Date().toISOString() });
      setEditingId(null);
    }
  };

  return (
    <div className="h-full flex flex-col p-6 space-y-6">
      <div className="flex items-end justify-between"><h1 className="text-2xl font-bold text-primary flex items-center gap-2"><Layers /> Flashcard Hub</h1><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="w-64" /></div>
      <ScrollArea className="flex-1 rounded-xl border bg-white/30 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map(card => (
            <Card key={card.id} className="shadow-sm border-none bg-white group">
              <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                <Badge variant="outline" className="text-[10px] uppercase font-bold text-primary bg-primary/5">
                  <MessageSquareQuote className="w-3 h-3 mr-1" /> Flashcard
                </Badge>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-primary" onClick={() => { setEditingId(card.id); setEditQ(card.question); setEditA(card.answer); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => user && deleteDocumentNonBlocking(doc(db, 'users', user.uid, 'flashcards', card.id))}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {editingId === card.id ? (
                  <div className="space-y-3">
                    <Input value={editQ} onChange={e => setEditQ(e.target.value)} placeholder="Question" />
                    <Textarea value={editA} onChange={e => setEditA(e.target.value)} placeholder="Answer" className="h-20" />
                    <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button><Button size="sm" onClick={() => handleSave(card.id)}>Save</Button></div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1"><p className="text-[10px] font-black uppercase text-slate-300">Question</p><p className="text-sm font-medium">{card.question}</p></div>
                    <div className="space-y-1 border-l pl-4"><p className="text-[10px] font-black uppercase text-slate-300">Answer</p><p className="text-sm text-slate-600 italic">{card.answer}</p></div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

// --- STUDY SESSION COMPONENT ---
export const StudySession = () => {
  const { user } = useUser();
  const db = useFirestore();
  const SRS_INTERVALS = { 1: 1, 2: 10, 3: 60, 4: 240, 5: 1440 };

  const [sessionState, setSessionState] = useState<'setup' | 'studying' | 'complete'>('setup');
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(20);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionCards, setSessionCards] = useState<any[]>([]);

  const foldersQuery = useMemoFirebase(() => user && db ? collection(db, 'users', user.uid, 'folders') : null, [user, db]);
  const { data: userFolders } = useCollection(foldersQuery);

  const flashcardsQuery = useMemoFirebase(() => user && db ? collection(db, 'users', user.uid, 'flashcards') : null, [user, db]);
  const { data: allFlashcards } = useCollection(flashcardsQuery);

  const expandedFolderIds = useMemo(() => {
    if (selectedFolderIds.size === 0) return new Set<string>();
    const allIds = new Set(selectedFolderIds);
    let added = true;
    while (added) {
      added = false;
      userFolders?.forEach(f => { if (f.parentId && allIds.has(f.parentId) && !allIds.has(f.id)) { allIds.add(f.id); added = true; } });
    }
    return allIds;
  }, [selectedFolderIds, userFolders]);

  const availableCards = useMemo(() => {
    if (!allFlashcards) return [];
    let filtered = allFlashcards.filter(c => !c.nextReview || new Date(c.nextReview) <= new Date());
    if (selectedFolderIds.size > 0) filtered = filtered.filter(c => expandedFolderIds.has(c.folderId));
    return filtered.sort((a,b) => (a.nextReview ? new Date(a.nextReview).getTime() : 0) - (b.nextReview ? new Date(b.nextReview).getTime() : 0));
  }, [allFlashcards, expandedFolderIds, selectedFolderIds]);

  const handleStart = () => {
    if (availableCards.length === 0) return toast({ title: "No cards due" });
    setSessionCards(availableCards.slice(0, Math.max(0, limit)));
    setCurrentIndex(0);
    setShowAnswer(false);
    setSessionState('studying');
  };

  const handleLevelSelect = (level: number) => {
    if (!user || !db) return;
    const card = sessionCards[currentIndex];
    const nextDate = new Date();
    nextDate.setMinutes(nextDate.getMinutes() + (SRS_INTERVALS[level as keyof typeof SRS_INTERVALS] || 1));
    updateDocumentNonBlocking(doc(db, 'users', user.uid, 'flashcards', card.id), { nextReview: nextDate.toISOString(), updatedAt: new Date().toISOString() });
    if (currentIndex < sessionCards.length - 1) { setCurrentIndex(currentIndex + 1); setShowAnswer(false); }
    else setSessionState('complete');
  };

  const renderHierarchy = (folders: any[], parentId: string | null = null, depth = 0) => {
    return folders.filter(f => f.parentId === parentId).sort((a,b) => a.name.localeCompare(b.name)).map(f => (
      <React.Fragment key={f.id}>
        <div 
          onClick={() => { const n = new Set(selectedFolderIds); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); setSelectedFolderIds(n); }}
          className={cn("flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer mb-2", selectedFolderIds.has(f.id) ? "border-primary bg-primary/5" : "bg-white border-transparent")}
          style={{ marginLeft: `${depth * 1.5}rem` }}
        >
          <Checkbox checked={selectedFolderIds.has(f.id)} className="pointer-events-none" />
          <Folder className="w-4 h-4 text-primary/40 shrink-0" />
          <span className="font-semibold truncate">{f.name}</span>
        </div>
        {renderHierarchy(folders, f.id, depth + 1)}
      </React.Fragment>
    ));
  };

  if (sessionState === 'setup') return (
    <div className="h-full p-10 bg-slate-50 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-8">
        <header><h1 className="text-3xl font-black text-slate-800 flex items-center gap-3"><BrainCircuit className="text-primary w-10 h-10" /> Intelligence Hub</h1></header>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2 border-none shadow-sm"><CardHeader><CardTitle>Select Topics</CardTitle></CardHeader><CardContent>{userFolders && renderHierarchy(userFolders)}</CardContent></Card>
          <div className="space-y-6">
            <Card className="border-none shadow-sm"><CardHeader><CardTitle>Config</CardTitle></CardHeader><CardContent><div className="space-y-4"><div className="space-y-2"><Label>Card Limit</Label><Input type="number" value={limit} onChange={e => setLimit(parseInt(e.target.value) || 0)} /></div><p className="text-sm font-medium">Due: {availableCards.length}</p></div></CardContent></Card>
            <Button onClick={handleStart} className="w-full h-14 text-lg font-black rounded-2xl bg-primary shadow-xl">Launch Session <ArrowRight className="ml-2" /></Button>
          </div>
        </div>
      </div>
    </div>
  );

  if (sessionState === 'studying') return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="p-4 bg-white border-b flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3"><BrainCircuit className="text-primary" /><p className="text-sm font-bold">Card {currentIndex + 1} of {sessionCards.length}</p></div>
        <Button variant="ghost" size="sm" onClick={() => setSessionState('setup')} className="hover:text-destructive">Quit</Button>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center p-10">
        <div className="relative perspective-1000 w-full max-w-2xl aspect-[16/9] cursor-pointer" onClick={() => setShowAnswer(!showAnswer)}>
          <div className={cn("relative w-full h-full transition-transform duration-700 transform-style-3d shadow-2xl rounded-3xl", showAnswer ? "rotate-y-180" : "")}>
            <div className="absolute inset-0 backface-hidden bg-white flex items-center justify-center p-12 text-center rounded-3xl border">
              <p className="text-2xl font-medium">{sessionCards[currentIndex].question}</p>
            </div>
            <div className="absolute inset-0 backface-hidden rotate-y-180 bg-primary flex items-center justify-center p-12 text-center text-white rounded-3xl">
              <p className="text-2xl font-medium">{sessionCards[currentIndex].answer}</p>
            </div>
          </div>
        </div>
        {showAnswer && (
          <div className="mt-10 w-full max-w-2xl grid grid-cols-5 gap-3 animate-in fade-in slide-in-from-bottom-2">
            {[1,2,3,4,5].map(l => (
              <Button key={l} variant="outline" onClick={() => handleLevelSelect(l)} className="h-14 flex flex-col border-2 font-black">{l}<span className="text-[8px] uppercase">{l===1?'Hard':l===5?'Easy':''}</span></Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col items-center justify-center bg-slate-50 text-center space-y-6">
      <CheckCircle2 className="w-16 h-16 text-green-500 animate-bounce" />
      <h2 className="text-3xl font-black">Session Complete!</h2>
      <Button onClick={() => setSessionState('setup')} className="rounded-xl px-8 h-12 font-bold bg-primary shadow-lg">Back to Hub</Button>
    </div>
  );
};
