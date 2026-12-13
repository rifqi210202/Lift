import { X } from 'lucide-react';

interface ReferenceModalProps {
  open: boolean;
  onClose: () => void;
}

const REFERENCE_MOCKUPS = [
  {
    src: '/assets/aistudio/1797141570279_e5ad245d.jpg',
    title: 'Panel Tombol & Indikator Interior',
  },
  {
    src: '/assets/aistudio/1797141449812_55d2098a.jpg',
    title: 'Interior Kabin & Lantai Granit',
  },
  {
    src: '/assets/aistudio/1797141445800_51d84971.jpg',
    title: 'Tampak Belakang & Mekanik Atas',
  },
  {
    src: '/assets/aistudio/1797141442548_98399d35.jpg',
    title: 'Potongan Samping & Kaca',
  },
  {
    src: '/assets/aistudio/1797141439387_a09e279a.jpg',
    title: 'Tampak Depan & Header Luar',
  },
];

export function ReferenceModal({ open, onClose }: ReferenceModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Referensi Mockup Lift"
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] overflow-y-auto rounded-xl bg-white border border-zinc-200 shadow-xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">Referensi Mockup Lift</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              5 sudut desain acuan yang diterapkan pada model 3D .GLB
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup referensi mockup"
            className="w-9 h-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 flex items-center justify-center text-zinc-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {REFERENCE_MOCKUPS.map((item) => (
            <figure key={item.src} className="space-y-1.5">
              <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-zinc-100 border border-zinc-200">
                <img
                  src={item.src}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="text-xs font-medium text-zinc-700">{item.title}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
