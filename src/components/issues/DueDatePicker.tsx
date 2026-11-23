"use client";
import { useTranslation, useLanguage } from "@/providers/LanguageProvider";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@/components/ui";
import { cn, formatDate } from "@/utils";
const pad = (n: number) => String(n).padStart(2, "0");
const valueOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateOf = (value: string) => new Date(`${value}T12:00:00`);
export function DueDatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslation();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"quick" | "calendar">("quick");
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(() => {
    const date = value ? dateOf(value) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: offset + count }, (_, index) =>
      index < offset ? null : new Date(month.getFullYear(), month.getMonth(), index - offset + 1),
    );
  }, [month]);
  const choose = (date: Date) => {
    onChange(valueOf(date));
    setOpen(false);
    setView("quick");
  };
  const quick = (daysFromToday: number) => {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    choose(date);
  };
  const label = value ? formatDate(value) : t("issues.setDueDate");
  const quickMenu = (
    <div className="space-y-1">
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start font-semibold"
        onClick={() => quick(0)}
      >
        {t("common.today")}
      </Button>
      <div className="border-t pt-1">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground"
          onClick={() => setView("calendar")}
        >
          <CalendarDays className="h-4 w-4" />
          {t("issues.custom")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="relative w-full justify-start gap-2"
          onClick={() => quick(1)}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          {t("issues.tomorrow")}
          <span className="ml-auto text-xs text-muted-foreground">
            {new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
              weekday: "short",
              day: "numeric",
              month: "numeric",
            }).format(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1))}
          </span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="relative w-full justify-start gap-2"
          onClick={() => quick((7 - today.getDay() + 6) % 7)}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          {t("issues.thisWeekend")}
          <span className="ml-auto text-xs text-muted-foreground">{t("common.sunShort")}</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="relative w-full justify-start gap-2"
          onClick={() => quick(7)}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          {t("issues.inOneWeek")}
          <span className="ml-auto text-xs text-muted-foreground">
            {new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
              weekday: "short",
              day: "numeric",
              month: "numeric",
            }).format(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7))}
          </span>
        </Button>
      </div>
      {value && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-destructive"
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
        >
          {t("issues.clearDueDate")}
        </Button>
      )}
    </div>
  );
  const calendar = (
    <div>
      <div className="mb-2 flex items-center justify-between border-b pb-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-semibold">
          {new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
            month: "long",
            year: "numeric",
          }).format(month)}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
        {[
          "common.monShort",
          "common.tueShort",
          "common.wedShort",
          "common.thuShort",
          "common.friShort",
          "common.satShort",
          "common.sunShort",
        ].map((day) => (
          <span key={day} className="py-1">
            {t(day)}
          </span>
        ))}
        {days.map((day, index) =>
          day ? (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => choose(day)}
              className={cn(
                "h-9 rounded-md text-sm hover:bg-accent",
                valueOf(day) === value && "bg-primary text-primary-foreground",
              )}
            >
              {day.getDate()}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="mt-2 w-full justify-start font-semibold"
        onClick={() => quick(0)}
      >
        {t("common.today")}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="mt-1 w-full justify-start"
        onClick={() => setView("quick")}
      >
        {t("issues.quickOptions")}
      </Button>
    </div>
  );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setView("quick");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          aria-label={t("common.dueDate")}
          className="h-10 w-full justify-start font-normal shadow-sm"
        >
          <CalendarDays className="h-4 w-4" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[18rem] p-2">
        {view === "quick" ? quickMenu : calendar}
      </PopoverContent>
    </Popover>
  );
}
