import { useState, type ComponentProps } from "react";
import { classNames } from "./classNames";

export type LazyImageProps = Omit<ComponentProps<"img">, "loading" | "alt"> & {
  alt: string;
};

// A lazy image with a placeholder background until it has loaded
// (`img[loading="lazy"]:not(.loaded)` in sc2.css). A new source starts unloaded
// again.
export function LazyImage(props: LazyImageProps) {
  return <LoadedClassImage key={props.src} {...props} />;
}

function LoadedClassImage({
  alt,
  className,
  onLoad,
  ...props
}: LazyImageProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      {...props}
      alt={alt}
      loading="lazy"
      className={classNames(className, loaded && "loaded")}
      onLoad={(event) => {
        setLoaded(true);
        onLoad?.(event);
      }}
    />
  );
}
