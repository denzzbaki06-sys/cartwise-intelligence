import { useEffect, useState } from "react";
import api from "../api/axios";
import { wardrobeImageSource } from "../api/wardrobeImage.js";

const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];

export default function useWardrobeImage(imageUrl) {
    const source = wardrobeImageSource(imageUrl);
    const endpoint = source?.kind === "private" ? source.endpoint : null;
    const [loaded, setLoaded] = useState(null);

    useEffect(() => {
        if (!endpoint) return;
        const controller = new AbortController();
        let active = true;
        let objectUrl;

        api.get(endpoint, { responseType: "blob", signal: controller.signal })
            .then(({ data }) => {
                if (!active || !(data instanceof Blob) || !acceptedTypes.includes(data.type)) return;
                objectUrl = URL.createObjectURL(data);
                setLoaded({ endpoint, url: objectUrl });
            })
            .catch(() => {
                // No file, offline or denied: keep the existing placeholder.
            });

        return () => {
            active = false;
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [endpoint]);

    if (source?.kind === "external") return source.url;
    return endpoint && loaded?.endpoint === endpoint ? loaded.url : "";
}

