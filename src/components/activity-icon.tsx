import {
  Atom, BookOpen, Bot, Calculator, FolderOpen, Globe2, Languages, Monitor, NotebookPen, Palette, ScrollText, Sparkles,
} from "lucide-react";

const RULES: [RegExp, typeof Atom][] = [
  [/math/i, Calculator], [/social/i, Globe2], [/scien/i, Atom], [/hindi/i, Languages], [/sanskrit/i, ScrollText],
  [/art|craft|draw/i, Palette], [/robot/i, Bot], [/comput|cod/i, Monitor], [/english/i, BookOpen],
  [/general/i, Sparkles], [/other/i, FolderOpen],
];

/** Picks an icon from the activity's name, so activities added later get one too. */
export function ActivityIcon({ name, className }: { name: string; className?: string }) {
  const Icon = RULES.find(([rule]) => rule.test(name))?.[1] ?? NotebookPen;
  return <Icon className={className} aria-hidden />;
}
