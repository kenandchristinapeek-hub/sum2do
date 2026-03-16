import { useState } from "react";
import { ArrowLeft, Shield, AlertTriangle, Ban, Trash2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const MOCK_REPORTS = [
  { id: "1", reporter: "liftqueen", reported: "fakeuser99", reason: "Fake profile", description: "Profile photo is clearly a stock image.", status: "open", created: "2h ago" },
  { id: "2", reporter: "hoopking", reported: "creepyguy", reason: "Creepy behavior", description: "Sent inappropriate messages in meetup chat.", status: "open", created: "5h ago" },
  { id: "3", reporter: "pacequeen", reported: "spambot", reason: "Spam", description: "Posting promotional links in every chat.", status: "open", created: "1d ago" },
];

const MOCK_STATS = {
  totalUsers: 14281,
  activeReports: 3,
  bannedUsers: 12,
  reportRate: "0.02%",
};

export default function AdminDashboard() {
  const navigate = useNavigate();

  return (
    <div className="min-h-svh bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">MODERATION_QUEUE</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-4xl mx-auto">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Users", value: MOCK_STATS.totalUsers.toLocaleString() },
            { label: "Active Reports", value: MOCK_STATS.activeReports.toString() },
            { label: "Banned", value: MOCK_STATS.bannedUsers.toString() },
            { label: "Report Rate", value: MOCK_STATS.reportRate },
          ].map((stat) => (
            <div key={stat.label} className="border border-border rounded-lg p-4 bg-card">
              <p className="text-2xl font-black font-mono-tabular text-foreground">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Reports */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Open Reports</h2>
          <div className="space-y-3">
            {MOCK_REPORTS.map((report) => (
              <div key={report.id} className="border border-border rounded-lg p-4 bg-card space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-destructive/10 text-destructive">
                      {report.reason}
                    </span>
                    <p className="text-sm text-foreground mt-2">{report.description}</p>
                    <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                      <span>By: <span className="text-foreground font-semibold">@{report.reporter}</span></span>
                      <span>Against: <span className="text-foreground font-semibold">@{report.reported}</span></span>
                      <span className="font-mono-tabular">{report.created}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="gap-1">
                    <Eye size={14} /> Review
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1 text-destructive">
                    <Ban size={14} /> Ban User
                  </Button>
                  <Button variant="ghost" size="sm" className="gap-1">
                    <Trash2 size={14} /> Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
