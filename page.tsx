
"use client"

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { NoteEditor, ExplanationsTab, FlashcardsTab, StudySession } from '@/components/DocuSparkMain';
import { Toaster } from '@/components/ui/toaster';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { BookOpen, Database, Loader2, BrainCircuit, Layers } from 'lucide-react';
import { useUser, useAuth, initiateAnonymousSignIn } from '@/firebase';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';

export default function Home() {
  const [activeTab, setActiveTab] = useState('notes');
  const { user, isUserLoading } = useUser();
  const auth = useAuth();

  useEffect(() => {
    if (!isUserLoading && !user && auth) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  if (isUserLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground">Initializing DocuSpark...</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full overflow-hidden text-foreground bg-background">
        <Sidebar onStartStudy={() => setActiveTab('study')} />
        <main className="flex-1 flex flex-col min-w-0 bg-background h-screen overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
            <div className="bg-white border-b px-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="h-9 w-9" />
                <TabsList className="bg-transparent border-none p-0 gap-4 sm:gap-6">
                  <TabsTrigger 
                    value="notes" 
                    className="h-14 px-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none font-semibold text-muted-foreground text-xs sm:text-sm"
                  >
                    <BookOpen className="w-4 h-4 mr-2 hidden sm:block" />
                    Notes
                  </TabsTrigger>
                  <TabsTrigger 
                    value="explanations"
                    className="h-14 px-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none font-semibold text-muted-foreground text-xs sm:text-sm"
                  >
                    <Database className="w-4 h-4 mr-2 hidden sm:block" />
                    Explanation Hub
                  </TabsTrigger>
                  <TabsTrigger 
                    value="flashcards"
                    className="h-14 px-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none font-semibold text-muted-foreground text-xs sm:text-sm"
                  >
                    <Layers className="w-4 h-4 mr-2 hidden sm:block" />
                    Flashcard Hub
                  </TabsTrigger>
                  <TabsTrigger 
                    value="study"
                    className="h-14 px-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none font-semibold text-muted-foreground text-xs sm:text-sm"
                  >
                    <BrainCircuit className="w-4 h-4 mr-2 hidden sm:block" />
                    Study Session
                  </TabsTrigger>
                </TabsList>
              </div>
            </div>
            <TabsContent value="notes" className="flex-1 m-0 p-0 overflow-hidden outline-none">
              <NoteEditor />
            </TabsContent>
            <TabsContent value="explanations" className="flex-1 m-0 p-0 overflow-hidden outline-none">
              <ExplanationsTab />
            </TabsContent>
            <TabsContent value="flashcards" className="flex-1 m-0 p-0 overflow-hidden outline-none">
              <FlashcardsTab />
            </TabsContent>
            <TabsContent value="study" className="flex-1 m-0 p-0 overflow-hidden outline-none">
              <StudySession />
            </TabsContent>
          </Tabs>
        </main>
      </div>
      <Toaster />
    </SidebarProvider>
  );
}
