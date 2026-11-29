import BookForm from "@/components/ui/BookForm";

const EVENT_OPTIONS = [
  { value: "הופעה להקת היבא", label: "הופעה להקת היבא (הרכב מלא)" },
  { value: "הופעה להקת היבא דואו", label: "הופעה להקת היבא דואו" },
];

export default function BookHibaPage() {
  return <BookForm eventOptions={EVENT_OPTIONS} />;
}
