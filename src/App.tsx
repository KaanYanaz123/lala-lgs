import { useState } from 'react';
import { AppProvider } from './context/AppContext';
import { FocusModal } from './components/FocusModal';
import { VoiceCallModal } from './components/VoiceCallModal';
import { AdventureView } from './pages/AdventureView';
import { ChatView } from './pages/ChatView';
import { HomeView } from './pages/HomeView';
import { PlanView } from './pages/PlanView';
import { SettingsView } from './pages/SettingsView';
import type { PageRoute, PlanTask } from './types/lala';

function LalaShell() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusTask, setFocusTask] = useState<PlanTask | null>(null);

  const handleStartFocus = (task: PlanTask | null) => {
    setFocusTask(task);
    setFocusOpen(true);
  };

  const handleNeedApiKey = () => {
    setVoiceOpen(false);
    setFocusOpen(false);
    setRoute('settings');
  };

  return (
    <div className="desktop-dots min-h-screen w-full flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-[#FAFBF8] sm:border-x-2 sm:border-[#1A1C19] flex flex-col">
        {route === 'home' && (
          <HomeView
            onNavigate={setRoute}
            onOpenVoice={() => setVoiceOpen(true)}
          />
        )}
        {route === 'plan' && (
          <PlanView onNavigate={setRoute} onStartFocus={handleStartFocus} />
        )}
        {route === 'chat' && (
          <ChatView
            onNavigate={setRoute}
            onOpenVoice={() => setVoiceOpen(true)}
          />
        )}
        {route === 'adventure' && <AdventureView onNavigate={setRoute} />}
        {route === 'settings' && <SettingsView onNavigate={setRoute} />}
      </div>

      <VoiceCallModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onNeedApiKey={handleNeedApiKey}
      />

      <FocusModal
        open={focusOpen}
        initialTask={focusTask}
        onClose={() => setFocusOpen(false)}
        onNeedApiKey={handleNeedApiKey}
      />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <LalaShell />
    </AppProvider>
  );
}

export default App;
