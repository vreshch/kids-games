import { QrCode } from '@/components/book/qr-code';

/** The join link as a QR code, drawn on the device so the link never leaves it. */
export function JoinQr({ link }: { link: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <QrCode
        text={link}
        label="QR code to join the game"
        className="short:size-32 size-44 shrink-0 rounded-xl"
      />
      <span className="text-sm text-neutral-200">📷 Scan to join</span>
    </div>
  );
}
