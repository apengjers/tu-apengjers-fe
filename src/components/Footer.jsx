import { FiExternalLink } from "react-icons/fi";

// Tambah Instagram, TikTok, dan lainnya di sini kalau akunnya sudah ada.
const links = [
  { label: "Toko ApengJers di itemku", url: "https://www.itemku.com/id/t/apengjers" },
];

export default function Footer() {
  return (
    <footer className="bg-blue-50 py-10">
      <div className="container mx-auto px-4">
        <ul className="mb-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
          {links.map(({ label, url }) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-900 hover:underline">
                {label} <FiExternalLink aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <p className="text-center text-sm text-gray-600">
          Copyright &copy; 2023 Apengjers. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
