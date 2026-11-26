import { useEffect, useRef } from "react";

export default function CandidateViewer({ image, nextImage, followingImage, onZoom }) {
  const preloaded = useRef(new Map());

  useEffect(() => {
    const upcomingUrls = [image?.url, nextImage?.url, followingImage?.url];
    const images = preloaded.current;
    for (const url of images.keys()) {
      if (!upcomingUrls.includes(url)) images.delete(url);
    }

    for (const url of upcomingUrls.slice(1)) {
      if (!url || images.has(url)) continue;
      const preview = new Image();
      preview.src = url;
      preview.decode().catch(() => {});
      images.set(url, preview);
    }
  }, [image?.url, nextImage?.url, followingImage?.url]);

  return (
    <div className="candidate-viewer">
      {image ? (
        <div
          className="image-wrapper"
          onClick={onZoom}
          style={{ cursor: "zoom-in" }}
        >
          <img src={image.url} alt={image.name} />
          <div className="dark-mode-overlay" />
        </div>
      ) : (
        <p>No image</p>
      )}
    </div>
  );
}
