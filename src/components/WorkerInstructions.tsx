import { useState } from "react";

export function WorkerInstructions() {
  const [showInstructions, setShowInstructions] = useState(false);

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <div className="flex justify-between items-center">
        <h3 className="text-blue-800 font-medium">👥 For Store Workers</h3>
        <button
          onClick={() => setShowInstructions(!showInstructions)}
          className="text-blue-600 hover:text-blue-800 text-sm"
        >
          {showInstructions ? "Hide" : "Show"} Instructions
        </button>
      </div>
      
      {showInstructions && (
        <div className="mt-3 text-blue-700 text-sm space-y-2">
          <p><strong>Step 1:</strong> Ask your store owner to create a worker account for you</p>
          <p><strong>Step 2:</strong> Get your email and temporary password from the owner</p>
          <p><strong>Step 3:</strong> Sign up with any email/password on this app</p>
          <p><strong>Step 4:</strong> Click "Link Worker Account" and enter your worker credentials</p>
          <p><strong>Step 5:</strong> You're ready to use the system!</p>
        </div>
      )}
    </div>
  );
}
