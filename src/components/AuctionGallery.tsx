import { useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

export function AuctionGallery({
  images,
  purged,
  alt,
}: {
  images: string[];
  purged?: boolean;
  alt: string;
}) {
  const [idx, setIdx] = useState(0);
  if (purged) {
    return (
      <div className="w-full aspect-[3/4] rounded-md bg-muted/60 border border-border flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
        Imágenes archivadas para ahorrar espacio
      </div>
    );
  }
  if (!images || images.length === 0) {
    return (
      <div className="w-full aspect-[3/4] rounded-md bg-muted flex items-center justify-center text-muted-foreground">
        Sin imagen
      </div>
    );
  }
  if (images.length === 1) {
    return (
      <img
        src={images[0]}
        alt={alt}
        className="w-full aspect-[3/4] object-cover rounded-md border border-border"
      />
    );
  }
  return (
    <Carousel className="w-full" opts={{ loop: true }}>
      <CarouselContent>
        {images.map((src, i) => (
          <CarouselItem key={i}>
            <img src={src} alt={`${alt} ${i + 1}`} className="w-full aspect-[3/4] object-cover rounded-md border border-border" />
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="left-2" />
      <CarouselNext className="right-2" />
      <div className="flex justify-center gap-1 mt-2">
        {images.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-primary" : "bg-muted-foreground/40"}`}
            onClick={() => setIdx(i)}
          />
        ))}
      </div>
    </Carousel>
  );
}