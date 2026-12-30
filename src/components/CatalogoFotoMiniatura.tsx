// Miniatura da foto do produto (celular): preenche o quadro e respeita
// o ponto de foco (posição X/Y) e o zoom acima de 100% definidos na Vitrine.
type Props = {
  src: string;
  posicaoX?: number | null;
  posicaoY?: number | null;
  zoom?: number | null;
  className?: string;
};

export function CatalogoFotoMiniatura({ src, posicaoX, posicaoY, zoom, className = '' }: Props) {
  const x = limitar(posicaoX, 0, 100, 50);
  const y = limitar(posicaoY, 0, 100, 50);
  const escala = Math.max(1, limitar(zoom, 60, 180, 100) / 100);
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
      style={{ objectPosition: `${x}% ${y}%`, transform: `scale(${escala})`, transformOrigin: `${x}% ${y}%` }}
    />
  );
}

function limitar(valor: unknown, min: number, max: number, padrao: number) {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
}
