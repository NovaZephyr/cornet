import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassInput } from "@/components/liquid-glass/glass-input";

type ShellSearchProps = { historical?: boolean; cosmephant?: boolean; centered?: boolean; liquidGlass?: boolean };

export function ShellSearch({ historical = false, cosmephant = false, centered = false, liquidGlass = false }: ShellSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/", search: query.trim() ? { q: query.trim() } : {} });
  };

  return (
    <form className={historical ? "cn-shell-search cn-shell-search--historical" : cosmephant ? "cn-shell-search cn-shell-search--cosmephant" : centered ? "cn-shell-search cn-shell-search--centered" : "cn-shell-search"} onSubmit={handleSubmit}>
      {liquidGlass ? (
        <>
          <GlassInput
            value={query}
            onValueChange={setQuery}
            size="md"
            material="clear"
            className="min-w-0 flex-1"
            start={<Search className="h-4 w-4" aria-hidden="true" />}
            placeholder="Buscar en Cornet"
            aria-label="Buscar en Cornet"
          />
          <GlassButton type="submit" size="md" material="clear" icon={<Search className="h-4 w-4" />} aria-label="Buscar" className="!h-9 !w-9 !px-0" />
        </>
      ) : (
        <>
          <Search className="h-4 w-4" aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={cosmephant ? "" : "Buscar en Cornet"} aria-label="Buscar en Cornet" />
          <Button type="submit" variant="ghost" size={historical ? "sm" : "icon"} aria-label="Buscar">
            {historical ? "Search" : <Search className="h-4 w-4" />}
          </Button>
        </>
      )}
    </form>
  );
}
