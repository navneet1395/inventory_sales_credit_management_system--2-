import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { CustomSignInForm } from "./components/CustomSignInForm";
import { SignOutButton } from "./SignOutButton";
import { Toaster } from "sonner";
import { Dashboard } from "./components/Dashboard";
import { OwnerSignUp } from "./components/OwnerSignUp";
import { WorkerSignInModal } from "./components/WorkerSignInModal";
import { ProfileModal } from "./components/ProfileModal";
import { WorkerInstructions } from "./components/WorkerInstructions";
import { useState } from "react";

export default function App() {
  const [showWorkerSignIn, setShowWorkerSignIn] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm h-16 flex justify-between items-center border-b shadow-sm px-4">
        <h2 className="text-xl font-semibold text-primary">ShopManager</h2>
        <Authenticated>
          <div className="flex items-center space-x-4">
            <Content showProfile={showProfile} setShowProfile={setShowProfile} />
            <SignOutButton />
          </div>
        </Authenticated>
      </header>
      <main className="flex-1">
        <MainContent 
          showWorkerSignIn={showWorkerSignIn} 
          setShowWorkerSignIn={setShowWorkerSignIn}
          showProfile={showProfile}
          setShowProfile={setShowProfile}
        />
      </main>
      <Toaster />
    </div>
  );
}

function Content({ showProfile, setShowProfile }: { 
  showProfile: boolean; 
  setShowProfile: (show: boolean) => void; 
}) {
  const currentUser = useQuery(api.users.getCurrentUser);

  if (currentUser) {
    return (
      <>
        <button
          onClick={() => setShowProfile(true)}
          className="flex items-center space-x-2 text-gray-700 hover:text-gray-900"
        >
          <span className="text-sm">{currentUser.worker.name}</span>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
            {currentUser.worker.role}
          </span>
        </button>
        {showProfile && (
          <ProfileModal
            user={currentUser}
            onClose={() => setShowProfile(false)}
          />
        )}
      </>
    );
  }

  return null;
}

function MainContent({ 
  showWorkerSignIn, 
  setShowWorkerSignIn,
  showProfile,
  setShowProfile
}: { 
  showWorkerSignIn: boolean; 
  setShowWorkerSignIn: (show: boolean) => void;
  showProfile: boolean;
  setShowProfile: (show: boolean) => void;
}) {
  const currentUser = useQuery(api.users.getCurrentUser);

  if (currentUser === undefined) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Authenticated>
        {currentUser ? (
          <Dashboard user={currentUser} />
        ) : (
          <div className="flex justify-center items-center min-h-[400px]">
            <div className="text-center max-w-md">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome to ShopManager</h2>
              <p className="text-gray-600 mb-6">
                Choose how you want to get started:
              </p>
              
              <div className="space-y-4">
                <WorkerInstructions />
                
                <div className="bg-white p-6 rounded-lg shadow border">
                  <h3 className="text-lg font-semibold mb-2">Store Owner</h3>
                  <p className="text-gray-600 mb-4">Set up your new store</p>
                  <OwnerSignUp onSuccess={() => window.location.reload()} />
                </div>
                
                <div className="bg-white p-6 rounded-lg shadow border">
                  <h3 className="text-lg font-semibold mb-2">Store Worker</h3>
                  <p className="text-gray-600 mb-4">Link your worker account</p>
                  <button
                    onClick={() => setShowWorkerSignIn(true)}
                    className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700 transition-colors"
                  >
                    Link Worker Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Authenticated>

      <Unauthenticated>
        <div className="flex items-center justify-center min-h-[600px] p-8">
          <div className="w-full max-w-md mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold text-primary mb-4">ShopManager</h1>
              <p className="text-xl text-secondary">
                Complete inventory, sales & credit management
              </p>
            </div>

            <CustomSignInForm />
          </div>
        </div>
      </Unauthenticated>

      {/* Modals */}
      {showWorkerSignIn && (
        <WorkerSignInModal
          onClose={() => setShowWorkerSignIn(false)}
          onSuccess={() => {
            setShowWorkerSignIn(false);
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}
