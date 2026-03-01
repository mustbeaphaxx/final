
"use client"

import React, { useState } from 'react';
import { useStore } from '@/app/lib/store';
import { 
  FolderIcon, 
  FileText, 
  Plus, 
  ChevronRight, 
  ChevronDown, 
  MoreVertical, 
  Trash2, 
  Upload,
  Search,
  BookOpen,
  Edit2,
  Loader2,
  LogOut,
  User as UserIcon,
  LogIn,
  FolderPlus,
  BrainCircuit
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuAction,
  SidebarMenuSub,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { 
  useUser, 
  useFirestore, 
  useCollection, 
  useMemoFirebase,
  addDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
  useAuth,
  initiateGoogleSignIn,
  initiateSignOut
} from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface SidebarProps {
  onStartStudy?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onStartStudy }) => {
  const { user } = useUser();
  const db = useFirestore();
  const auth = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  
  const [renamingFolder, setRenamingFolder] = useState<{ id: string, name: string } | null>(null);
  const [renamingNote, setRenamingNote] = useState<{ id: string, title: string, folderId: string } | null>(null);
  const [isFolderRenameOpen, setIsFolderRenameOpen] = useState(false);
  const [isNoteRenameOpen, setIsNoteRenameOpen] = useState(false);

  const foldersQuery = useMemoFirebase(() => {
    if (!user || !db) return null;
    return collection(db, 'users', user.uid, 'folders');
  }, [user, db]);

  const { data: folders, isLoading: foldersLoading } = useCollection(foldersQuery);

  const handleCreateFolder = (parentId: string | null = null) => {
    if (!user || !db) return;
    const colRef = collection(db, 'users', user.uid, 'folders');
    const newId = doc(colRef).id;
    addDocumentNonBlocking(colRef, {
      id: newId,
      name: parentId ? 'New Subfolder' : 'New Folder',
      parentId,
      userId: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    toast({ title: parentId ? "Subfolder Created" : "Folder Created" });
  };

  const handleFileUpload = async (folderId: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx,.txt';
    input.onchange = async (e: any) => {
      const file = e.target.files[0];
      if (!file || !user || !db) return;
      const fileName = file.name.replace(/\.[^/.]+$/, "");
      try {
        if (file.name.toLowerCase().endsWith('.docx')) {
          const reader = new FileReader();
          reader.onload = async (res) => {
            const arrayBuffer = res.target?.result as ArrayBuffer;
            const mammoth = await import('mammoth');
            const result = await mammoth.extractRawText({ arrayBuffer });
            createNote(folderId, fileName, result.value);
          };
          reader.readAsArrayBuffer(file);
        } else {
          const reader = new FileReader();
          reader.onload = (res) => {
            createNote(folderId, fileName, res.target?.result as string);
          };
          reader.readAsText(file);
        }
      } catch (error) {
        toast({ variant: "destructive", title: "Upload Error" });
      }
    };
    input.click();
  };

  const createNote = (folderId: string, title: string, content: string = '') => {
    if (!user || !db) return;
    const colRef = collection(db, 'users', user.uid, 'folders', folderId, 'notes');
    const newId = doc(colRef).id;
    addDocumentNonBlocking(colRef, {
      id: newId, title: title.trim(), content, folderId, userId: user.uid,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    });
    toast({ title: "Note Created" });
  };

  const handleRenameFolder = () => {
    if (renamingFolder && renamingFolder.name.trim() && user && db) {
      updateDocumentNonBlocking(doc(db, 'users', user.uid, 'folders', renamingFolder.id), { 
        name: renamingFolder.name.trim(), updatedAt: new Date().toISOString() 
      });
      setIsFolderRenameOpen(false);
    }
  };

  const handleRenameNote = () => {
    if (renamingNote && renamingNote.title.trim() && user && db) {
      updateDocumentNonBlocking(doc(db, 'users', user.uid, 'folders', renamingNote.folderId, 'notes', renamingNote.id), { 
        title: renamingNote.title.trim(), updatedAt: new Date().toISOString() 
      });
      setIsNoteRenameOpen(false);
    }
  };

  return (
    <SidebarRoot collapsible="icon">
      <SidebarHeader className="p-4 border-b">
        <div className="flex items-center gap-2 px-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white shrink-0"><BookOpen className="w-5 h-5" /></div>
          <h1 className="text-xl font-bold text-primary tracking-tight truncate group-data-[collapsible=icon]:hidden">DocuSpark</h1>
        </div>
        <div className="mt-4 px-2 group-data-[collapsible=icon]:hidden">
           <Button onClick={onStartStudy} className="w-full justify-start bg-primary/10 text-primary hover:bg-primary/20 border-none h-10 font-bold"><BrainCircuit className="w-4 h-4 mr-2" /> Start Study</Button>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <div className="flex items-center justify-between px-2 mb-2 group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel className="p-0 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Folders</SidebarGroupLabel>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => handleCreateFolder()}><Plus className="w-3 h-3" /></Button>
          </div>
          <SidebarGroupContent>
            {foldersLoading ? <div className="flex justify-center p-4"><Loader2 className="w-4 h-4 animate-spin" /></div> : (
              <SidebarMenu>
                {folders?.filter(f => !f.parentId).map(folder => (
                  <FolderItem key={folder.id} folder={folder} onUpload={handleFileUpload} onCreateFolder={handleCreateFolder} onRenameStart={(f) => { setRenamingFolder(f); setIsFolderRenameOpen(true); }} onRenameNoteStart={(n) => { setRenamingNote(n); setIsNoteRenameOpen(true); }} allFolders={folders} />
                ))}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t bg-background/30">
        {user && !user.isAnonymous ? (
          <div className="flex items-center gap-3 px-1">
            <Avatar className="h-8 w-8 border shrink-0"><AvatarImage src={user.photoURL || undefined} /><AvatarFallback><UserIcon /></AvatarFallback></Avatar>
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-semibold truncate">{user.displayName || user.email}</p>
              <button onClick={() => initiateSignOut(auth)} className="text-[10px] text-muted-foreground hover:text-destructive flex items-center gap-1 mt-0.5"><LogOut className="h-2.5 w-2.5" /> Sign Out</button>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="w-full justify-start text-xs h-9 bg-white border-dashed border-2" onClick={() => initiateGoogleSignIn(auth)}><LogIn className="w-3 h-3 mr-2" /> Sign in with Google</Button>
        )}
      </SidebarFooter>

      <Dialog open={isFolderRenameOpen} onOpenChange={setIsFolderRenameOpen}>
        <DialogContent><DialogHeader><DialogTitle>Rename Folder</DialogTitle></DialogHeader>
          <Input value={renamingFolder?.name || ''} onChange={(e) => setRenamingFolder(prev => prev ? { ...prev, name: e.target.value } : null)} onKeyDown={(e) => e.key === 'Enter' && handleRenameFolder()} autoFocus />
          <DialogFooter><Button variant="outline" onClick={() => setIsFolderRenameOpen(false)}>Cancel</Button><Button onClick={handleRenameFolder}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isNoteRenameOpen} onOpenChange={setIsNoteRenameOpen}>
        <DialogContent><DialogHeader><DialogTitle>Rename Note</DialogTitle></DialogHeader>
          <Input value={renamingNote?.title || ''} onChange={(e) => setRenamingNote(prev => prev ? { ...prev, title: e.target.value } : null)} onKeyDown={(e) => e.key === 'Enter' && handleRenameNote()} autoFocus />
          <DialogFooter><Button variant="outline" onClick={() => setIsNoteRenameOpen(false)}>Cancel</Button><Button onClick={handleRenameNote}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarRoot>
  );
};

const FolderItem = ({ folder, onUpload, onCreateFolder, onRenameStart, onRenameNoteStart, allFolders }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useUser();
  const db = useFirestore();
  const { setActiveNote } = useStore();
  const query = useMemoFirebase(() => user && db && folder.id ? collection(db, 'users', user.uid, 'folders', folder.id, 'notes') : null, [user, db, folder.id]);
  const { data: notes } = useCollection(query);
  const subfolders = allFolders.filter((f: any) => f.parentId === folder.id);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton onClick={() => setIsOpen(!isOpen)}><ChevronRight className={cn("w-3 h-3 transition-transform", isOpen && "rotate-90")} /><FolderIcon className="w-4 h-4 mr-2" /><span>{folder.name}</span></SidebarMenuButton>
      <DropdownMenu><DropdownMenuTrigger asChild><SidebarMenuAction><MoreVertical /></SidebarMenuAction></DropdownMenuTrigger>
        <DropdownMenuContent side="right"><DropdownMenuItem onClick={() => { onCreateFolder(folder.id); setIsOpen(true); }}><Plus className="w-3.5 h-3.5 mr-2" /> New Subfolder</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onRenameStart(folder)}><Edit2 className="w-3.5 h-3.5 mr-2" /> Rename</DropdownMenuItem>
          <DropdownMenuItem className="text-destructive" onClick={() => deleteDocumentNonBlocking(doc(db!, 'users', user!.uid, 'folders', folder.id))}><Trash2 className="w-3.5 h-3.5 mr-2" /> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isOpen && (
        <SidebarMenuSub>
          {subfolders.map((sub: any) => <FolderItem key={sub.id} folder={sub} onUpload={onUpload} onCreateFolder={onCreateFolder} onRenameStart={onRenameStart} onRenameNoteStart={onRenameNoteStart} allFolders={allFolders} />)}
          {notes?.map((n: any) => (
            <SidebarMenuItem key={n.id}>
              <SidebarMenuButton onClick={() => setActiveNote(n.id, folder.id)}><FileText className="w-3.5 h-3.5 mr-2" /><span>{n.title}</span></SidebarMenuButton>
              <DropdownMenu><DropdownMenuTrigger asChild><SidebarMenuAction><MoreVertical /></SidebarMenuAction></DropdownMenuTrigger>
                <DropdownMenuContent side="right"><DropdownMenuItem onClick={() => onRenameNoteStart(n)}><Edit2 className="w-3.5 h-3.5 mr-2" /> Rename</DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => deleteDocumentNonBlocking(doc(db!, 'users', user!.uid, 'folders', folder.id, 'notes', n.id))}><Trash2 className="w-3.5 h-3.5 mr-2" /> Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  );
};
