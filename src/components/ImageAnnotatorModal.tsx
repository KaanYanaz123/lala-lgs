import { useEffect, useRef, useState } from 'react';
import {
  Crop,
  Highlighter,
  PenTool,
  RotateCw,
  Send,
  Square,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';

interface ImageAnnotatorModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (imageDataUrl: string, note: string) => void;
}

type DrawTool = 'pen' | 'highlighter' | 'rect' | 'crop';

const COLORS = ['#1A1C19', '#DC2626', '#E2FA96', '#2563EB'];
const MAX_DIM = 720;

export function ImageAnnotatorModal({
  open,
  onClose,
  onConfirm,
}: ImageAnnotatorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [tool, setTool] = useState<DrawTool>('pen');
  const [color, setColor] = useState<string>('#DC2626');
  const [lineWidth, setLineWidth] = useState<number>(4);
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );

  const drawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPtRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const strokePtsRef = useRef<Array<{ x: number; y: number }>>([]);
  const snapshotRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const drawDataUrlToCanvas = (dataUrl: string, resetHistory = false) => {
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      // Hem genişlik hem yükseklikte MAX_DIM sınırla (dikey telefon ekran görüntüleri şişmesin)
      const scale = Math.min(1, MAX_DIM / img.width, MAX_DIM / img.height);
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (resetHistory) {
        setHistory([canvas.toDataURL('image/jpeg', 0.8)]);
      }
    };
    img.src = dataUrl;
  };

  useEffect(() => {
    if (baseImage) {
      drawDataUrlToCanvas(baseImage, true);
    }
  }, [baseImage]);

  const restoreCleanBeforeOverlay = () => {
    if (tool === 'crop' && snapshotRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.putImageData(snapshotRef.current, 0, 0);
      setCropRect(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setBaseImage(result);
      setCropRect(null);
      setTool('pen');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  /**
   * Canvas CSS kutusu görselin kendi oranına birebir eşit olduğu için
   * (max-w-full max-h-[300px] w-auto h-auto mx-auto), rect tam olarak çizim alanını verir.
   */
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/jpeg', 0.8);
    setHistory((prev) => [...prev.slice(-14), url]);
  };

  const renderHighlighterStroke = (
    ctx: CanvasRenderingContext2D,
    pts: Array<{ x: number; y: number }>,
  ) => {
    if (!snapshotRef.current || pts.length === 0) return;
    ctx.putImageData(snapshotRef.current, 0, 0);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = lineWidth * 4.2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
    }
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !baseImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    drawingRef.current = true;
    startPtRef.current = pt;
    lastPtRef.current = pt;

    // Kırpma modunda önceki overlay varsa temiz anlık görüntüden başla
    if (tool === 'crop' && cropRect && snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    } else {
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }

    if (tool === 'pen') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
      ctx.stroke();
      ctx.restore();
    } else if (tool === 'highlighter') {
      strokePtsRef.current = [pt];
      renderHighlighterStroke(ctx, strokePtsRef.current);
    } else if (tool === 'crop') {
      setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);

    if (tool === 'pen') {
      // Her harekette sadece son segmenti çiz (O(1), sıfır gecikme)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      lastPtRef.current = pt;
    } else if (tool === 'highlighter') {
      strokePtsRef.current.push(pt);
      renderHighlighterStroke(ctx, strokePtsRef.current);
    } else if (tool === 'rect' && snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(
        startPtRef.current.x,
        startPtRef.current.y,
        pt.x - startPtRef.current.x,
        pt.y - startPtRef.current.y,
      );
      ctx.restore();
    } else if (tool === 'crop' && snapshotRef.current) {
      const rx = Math.max(0, Math.min(startPtRef.current.x, pt.x));
      const ry = Math.max(0, Math.min(startPtRef.current.y, pt.y));
      const rw = Math.min(canvas.width - rx, Math.abs(pt.x - startPtRef.current.x));
      const rh = Math.min(canvas.height - ry, Math.abs(pt.y - startPtRef.current.y));
      setCropRect({ x: rx, y: ry, w: rw, h: rh });
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.save();
      ctx.fillStyle = 'rgba(26, 28, 25, 0.38)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (rw >= 1 && rh >= 1) {
        ctx.putImageData(snapshotRef.current, 0, 0, rx, ry, rw, rh);
      }
      ctx.strokeStyle = '#E2FA96';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    strokePtsRef.current = [];
    if (tool !== 'crop') {
      pushSnapshot();
    }
  };

  const applyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas || !cropRect || cropRect.w < 20 || cropRect.h < 20 || !snapshotRef.current) {
      return;
    }
    const temp = document.createElement('canvas');
    temp.width = canvas.width;
    temp.height = canvas.height;
    const tctx = temp.getContext('2d');
    if (!tctx) return;
    tctx.putImageData(snapshotRef.current, 0, 0);

    const out = document.createElement('canvas');
    out.width = Math.round(cropRect.w);
    out.height = Math.round(cropRect.h);
    const octx = out.getContext('2d');
    if (!octx) return;
    octx.drawImage(
      temp,
      cropRect.x,
      cropRect.y,
      cropRect.w,
      cropRect.h,
      0,
      0,
      out.width,
      out.height,
    );
    const croppedUrl = out.toDataURL('image/jpeg', 0.82);
    setCropRect(null);
    setTool('pen');
    drawDataUrlToCanvas(croppedUrl, false);
    setHistory((prev) => [...prev.slice(-14), croppedUrl]);
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const next = history.slice(0, -1);
    setHistory(next);
    setCropRect(null);
    drawDataUrlToCanvas(next[next.length - 1], false);
  };

  const handleRotate = () => {
    const canvas = canvasRef.current;
    if (!canvas || !baseImage) return;
    // Kırpma overlay'ini döndürmeden önce temizle ki fotoğrafa yapışmasın
    restoreCleanBeforeOverlay();
    const out = document.createElement('canvas');
    out.width = canvas.height;
    out.height = canvas.width;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    const rotated = out.toDataURL('image/jpeg', 0.82);
    setCropRect(null);
    drawDataUrlToCanvas(rotated, false);
    setHistory((prev) => [...prev.slice(-14), rotated]);
  };

  const handleClear = () => {
    if (!baseImage) return;
    setCropRect(null);
    drawDataUrlToCanvas(baseImage, true);
  };

  const handleSend = () => {
    const canvas = canvasRef.current;
    if (!canvas || !baseImage) return;
    restoreCleanBeforeOverlay();
    const finalUrl = canvas.toDataURL('image/jpeg', 0.78);
    onConfirm(finalUrl, note.trim());
    setBaseImage(null);
    setNote('');
    setHistory([]);
    setCropRect(null);
    onClose();
  };

  const handleClose = () => {
    restoreCleanBeforeOverlay();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="annotator-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[410px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col max-h-[92dvh]"
    >
      <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
        <h2 id="annotator-title" className="font-pixel text-lg font-bold tracking-wide">
          FOTOĞRAF &amp; ÇİZİM
        </h2>
        <button
          type="button"
          onClick={handleClose}
          className="brutal-btn flex h-8 w-8 items-center justify-center bg-white"
          aria-label="Kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          id="lala-image-upload"
        />

        {!baseImage ? (
          <div className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[#1A1C19] bg-white px-4 py-10 text-center">
            <Upload className="h-8 w-8 stroke-[2]" />
            <div>
              <p className="text-xs font-bold">SORU VEYA DENEME KARNESİ YÜKLE</p>
              <p className="mt-1 text-[11px] text-[#8A8F86]">
                Yükledikten sonra kırpabilir, kalemle işaretleyip Lala’ya atabilirsin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="brutal-btn bg-[#E2FA96] px-4 py-2 text-xs font-bold"
              autoFocus
            >
              FOTOĞRAF SEÇ
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'pen', label: 'Kalem', Icon: PenTool },
                  { id: 'highlighter', label: 'Fosforlu', Icon: Highlighter },
                  { id: 'rect', label: 'Kutu', Icon: Square },
                  { id: 'crop', label: 'Kırp', Icon: Crop },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (tool === 'crop' && id !== 'crop') {
                      restoreCleanBeforeOverlay();
                    }
                    setTool(id);
                  }}
                  className={`flex items-center gap-1 border-2 border-[#1A1C19] px-2 py-1 text-[11px] font-bold ${
                    tool === id ? 'bg-[#1A1C19] text-white' : 'bg-white text-[#1A1C19]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleRotate}
                className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
                title="90 derece döndür"
                aria-label="90 derece döndür"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length <= 1}
                className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white disabled:opacity-40"
                title="Geri al"
                aria-label="Geri al"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
                title="Temizle"
                aria-label="Temizle"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-2 border-[#1A1C19] bg-white px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 border-2 border-[#1A1C19] ${
                      color === c ? 'outline-2 outline-offset-1 outline-[#1A1C19]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Renk ${c}`}
                  />
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold">
                <span>KALINLIK</span>
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={lineWidth}
                  onChange={(e) => setLineWidth(Number(e.target.value))}
                  className="w-16 accent-[#1A1C19]"
                />
              </label>
            </div>

            {/* Canvas: doğal en-boy oranında, sıfır letterbox kayması */}
            <div className="relative flex items-center justify-center border-2 border-[#1A1C19] bg-[#F0F0EC] p-1">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="block max-h-[300px] max-w-full w-auto h-auto cursor-crosshair touch-none"
              />
              {tool === 'crop' && cropRect && cropRect.w >= 20 && cropRect.h >= 20 && (
                <button
                  type="button"
                  onClick={applyCrop}
                  className="brutal-btn absolute right-2 bottom-2 bg-[#E2FA96] px-2.5 py-1 text-[11px] font-bold"
                >
                  KIRPMAYI UYGULA
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-[#1A1C19] bg-white px-2.5 py-1 text-[11px] font-bold"
              >
                DEĞİŞTİR
              </button>
              <span className="self-center text-[10px] text-[#8A8F86]">
                {tool === 'crop'
                  ? 'Kırpmak istediğin alanı sürükle ve uygula.'
                  : 'Takıldığın yeri daire içine alıp atabilirsin.'}
              </span>
            </div>

            <label className="block">
              <span className="mb-1 block text-[11px] font-bold">KISA NOT (İSTEĞE BAĞLI)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="örn: bu sorunun 2. adımında takıldım..."
                className="w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs focus:outline-none focus:bg-[#FAFBF8]"
              />
            </label>
          </>
        )}
      </div>

      {baseImage && (
        <div className="border-t-2 border-[#1A1C19] bg-white p-3">
          <button
            type="button"
            onClick={handleSend}
            className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            <Send className="h-3.5 w-3.5" />
            SOHBETE GÖNDER
          </button>
        </div>
      )}
    </dialog>
  );
}
