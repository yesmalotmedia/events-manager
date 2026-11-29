import BookForm from "@/components/ui/BookForm";

const EVENT_OPTIONS = [
  { value: "סיור מוזיקלי", label: "סיור מוזיקלי" },
  { value: "מופע נודד", label: "מופע נודד" },
  { value: "הופעה להקת רוח צפת", label: "הופעה להקת רוח צפת" },
  { value: "חגיגת בר מצווה עם מיאל ולהקת רוח צפת", label: "חגיגת בר מצווה עם מיאל ולהקת רוח צפת" },
  { value: "הופעה של מיאל", label: "הופעה של מיאל" },
];

export default function BookOtherPage() {
  return <BookForm eventOptions={EVENT_OPTIONS} />;
}
