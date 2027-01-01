import { useState } from "react";
import useWardrobeImage from "../hooks/useWardrobeImage";

export default function WardrobeImage({ imageUrl, alt, fallback }) {
    const source = useWardrobeImage(imageUrl);
    const [failedSource, setFailedSource] = useState("");
    return source && failedSource !== source ? (
        <img src={source} alt={alt} referrerPolicy="no-referrer" onError={() => setFailedSource(source)} />
    ) : fallback;
}
