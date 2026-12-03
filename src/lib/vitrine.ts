import type {
  Configuracao,
  Depoimento,
  GaleriaFoto,
  VitrineConfig,
} from "@/types/database";

export const VITRINE_FOTOS_KEY = "vitrine_fotos";
export const VITRINE_DEPOIMENTOS_KEY = "vitrine_depoimentos";

export const EMPTY_VITRINE: VitrineConfig = {
  heroFotoUrl: "",
  heroFotoLegenda: "",
  galeria: [],
  depoimentos: [],
};

export function parseVitrineFromConfigs(
  configs: Pick<Configuracao, "chave" | "valor">[]
): VitrineConfig {
  const result: VitrineConfig = {
    heroFotoUrl: "",
    heroFotoLegenda: "",
    galeria: [],
    depoimentos: [],
  };

  const fotosRaw = configs.find((c) => c.chave === VITRINE_FOTOS_KEY)?.valor;
  if (fotosRaw) {
    try {
      const parsed = JSON.parse(fotosRaw) as {
        heroFotoUrl?: string;
        heroFotoLegenda?: string;
        galeria?: GaleriaFoto[];
      };
      result.heroFotoUrl =
        typeof parsed.heroFotoUrl === "string" ? parsed.heroFotoUrl : "";
      result.heroFotoLegenda =
        typeof parsed.heroFotoLegenda === "string"
          ? parsed.heroFotoLegenda
          : "";
      result.galeria = Array.isArray(parsed.galeria)
        ? parsed.galeria.filter((g) => g && typeof g.url === "string" && g.url)
        : [];
    } catch {
      // Ignore malformed JSON
    }
  }

  const depRaw = configs.find(
    (c) => c.chave === VITRINE_DEPOIMENTOS_KEY
  )?.valor;
  if (depRaw) {
    try {
      const parsed = JSON.parse(depRaw) as Depoimento[];
      result.depoimentos = Array.isArray(parsed)
        ? parsed.filter(
            (d) =>
              d &&
              typeof d.cliente === "string" &&
              typeof d.texto === "string" &&
              d.texto.trim().length > 0
          )
        : [];
    } catch {
      // Ignore malformed JSON
    }
  }

  return result;
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1100,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("Arquivo selecionado não é uma imagem válida."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const webp = canvas.toDataURL("image/webp", quality);
        if (webp.startsWith("data:image/webp")) {
          resolve(webp);
          return;
        }
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
