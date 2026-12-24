import { createPortal } from "react-dom";

export default function Toast({ message }) {

    if (!message) {
        return null;
    }

    return createPortal(
        <div
            role="alert"
            style={{
                position: "fixed",
                bottom: "calc(255px + env(safe-area-inset-bottom, 0px))",
                left: "50%",
                transform: "translateX(-50%)",

                width: "max-content",
                maxWidth: "calc(100% - 40px)",
                boxSizing: "border-box",

                background: "rgba(229, 233, 236, 0.97)",
                color: "rgba(24, 32, 38, 0.97)",

                padding: "14px 20px",
                borderRadius: 12,

                fontSize: 14,
                fontWeight: 500,
                fontFamily: "'Inter', sans-serif",
                textAlign: "center",
                overflowWrap: "anywhere",

                border: "1px solid rgba(255,255,255,0.12)",
                boxShadow: "0 4px 20px rgba(0,0,0,0.35)",

                zIndex: 10000,
                pointerEvents: "none",
            }}
        >
            {message}
        </div>,

        document.body
    );
}