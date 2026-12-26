import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusModal } from './components/FocusModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { VoiceCallModal } from './components/VoiceCallModal';
import { AdventureView } from './pages/AdventureView';
import { ChatView } from './pages/ChatView';
import { HomeView } from './pages/HomeView';
import { PlanView } from './pages/PlanView';
import { SettingsView } from './pages/SettingsView';
import type { PageRoute, PlanTask } from './types/lala';

function LalaShell() {
  const { state } = useApp();
  const [route, setRoute] = useState<PageRoute>('home');
  const [wizardForced, setWizardForced] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusTask, setFocusTask] = useState<PlanTask | null>(null);

  const showWizard = !state.profile.onboarded || wizardForced;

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
    <div className="desktop-dots min-h-dvh w-full flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#FAFBF8] sm:border-x-2 sm:border-[#1A1C19] flex flex-col">
        {showWizard ? (
          <div key="wizard" className="animate-view-enter flex-1 flex flex-col">
            <OnboardingWizard
              onDone={() => {
                setWizardForced(false);
                setRoute('home');
              }}
            />
          </div>
        ) : (
          <div key={route} className="animate-view-enter flex-1 flex flex-col">
            {route === 'home' && (
              <HomeView
                onNavigate={setRoute}
                onOpenVoice={() => setVoiceOpen(true)}
                onOpenWizard={() => setWizardForced(true)}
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
            {route === 'settings' && (
              <SettingsView
                onNavigate={setRoute}
                onOpenWizard={() => setWizardForced(true)}
              />
            )}
          </div>
        )}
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
    <ErrorBoundary>
      <AppProvider>
        <LalaShell />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
