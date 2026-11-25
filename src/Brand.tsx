import mark from "../public/favicon.svg?raw";

const source = `data:image/svg+xml,${encodeURIComponent(mark)}`;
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
