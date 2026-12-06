import { createFileRoute } from "@tanstack/react-router";
import { CornetMusic } from "@/components/CornetMusic";

export const Route = createFileRoute("/music")({ component: CornetMusic });
