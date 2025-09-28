import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ImprovedSalesTab } from "./ImprovedSalesTab";
import { ImprovedInventoryTab } from "./ImprovedInventoryTab";
import { PurchasesTab } from "./PurchasesTab";
import { CreditTab } from "./CreditTab";
import { ReportsTab } from "./ReportsTab";
import { WorkersTab } from "./WorkersTab";
import { SalesReport } from "./SalesReport";

interface DashboardProps {
  user: any;
}

export function Dashboard({ user }: DashboardProps) {
  const [activeTab, setActiveTab] = useState("sales");
  const kpis = useQuery(api.reports.getDashboardKPIs);

  const tabs = [
    { id: "sales", label: "Sales", icon: "💰" },
    { id: "inventory", label: "Inventory", icon: "📦" },
    { id: "purchases", label: "Purchases", icon: "🛒", ownerOnly: true },
    { id: "credit", label: "Credit", icon: "💳" },
    // { id: "reports", label: "Reports", icon: "📊", ownerOnly: true },
    { id: "sales_report", label: "Sales Reports", icon: "📊" },

    { id: "workers", label: "Workers", icon: "👥", ownerOnly: true },
  ];

  const visibleTabs = tabs.filter(
    (tab) => !tab.ownerOnly || user.worker.role === "owner"
  );

  return (
    <div className="flex flex-col h-screen overflow-auto">
      {/* KPI Cards */}
      {user.worker.role === "owner" && (
        <div className="bg-white border-b p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-green-800">
                Today's Cash
              </h3>
              <p className="text-2xl font-bold text-green-900">
                ₹{kpis?.todayCashSales?.toLocaleString() || 0}
              </p>
            </div>
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-blue-800">
                Today's Credit
              </h3>
              <p className="text-2xl font-bold text-blue-900">
                ₹{kpis?.todayCreditSales?.toLocaleString() || 0}
              </p>
            </div>
            <div className="bg-orange-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-orange-800">
                Outstanding
              </h3>
              <p className="text-2xl font-bold text-orange-900">
                ₹{kpis?.totalOutstanding?.toLocaleString() || 0}
              </p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-red-800">Low Stock</h3>
              <p className="text-2xl font-bold text-red-900">
                {kpis?.lowStockCount || 0}
              </p>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-purple-800">
                Inventory Value
              </h3>
              <p className="text-2xl font-bold text-purple-900">
                ₹{kpis?.inventoryValue?.toLocaleString() || 0}
              </p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-gray-800">Total Items</h3>
              <p className="text-2xl font-bold text-gray-900">
                {kpis?.totalItems || 0}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="bg-white border-b">
        <nav className="flex space-x-8 px-6">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-4 px-2 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 ">
        {activeTab === "sales" && <ImprovedSalesTab user={user} />}
        {activeTab === "sales_report" && <SalesReport user={user} />}
        {activeTab === "inventory" && <ImprovedInventoryTab user={user} />}
        {activeTab === "purchases" && <PurchasesTab user={user} />}
        {activeTab === "credit" && <CreditTab user={user} />}
        {/* {activeTab === "reports" && <ReportsTab user={user} />} */}
        {activeTab === "workers" && <WorkersTab user={user} />}
      </div>
    </div>
  );
}
