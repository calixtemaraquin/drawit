const source =
  document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ??
  "favicon.svg";
export function Brand() {
  return (
    <>
      <img
        className="brand-symbol"
        src={source}
        alt=""
        width="30"
        height="30"
      />
      <span>Drawit</span>
    </>
  );
}
