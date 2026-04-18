import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const Settings = () => {
  const { user, signOut } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { setDisplayName(data?.display_name ?? ""); setLoading(false); });
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: displayName }).eq("user_id", user.id);
    if (error) toast.error(error.message); else toast.success("Profile updated");
    setSaving(false);
  };

  return (
    <div className="container py-6 space-y-6 max-w-2xl">
      <div>
        <p className="font-mono text-xs text-primary uppercase tracking-[0.3em] mb-2">// settings</p>
        <h1 className="text-3xl font-bold glow-text">Account</h1>
      </div>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : (
        <div className="terminal-panel p-5 space-y-4">
          <div className="space-y-1.5">
            <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Email</Label>
            <Input value={user?.email ?? ""} disabled className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Display name</Label>
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <Button onClick={save} disabled={saving} className="font-mono uppercase tracking-widest text-xs">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </div>
      )}

      <div className="terminal-panel p-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">Danger zone</p>
        <Button onClick={signOut} variant="destructive" className="font-mono uppercase tracking-widest text-xs">Sign out</Button>
      </div>
    </div>
  );
};

export default Settings;
