import P from "../theme/colors";

export default function FaultCard({
    faults = []
}) {
    return (
        <div
            style={{
                background:
                    "rgba(22, 38, 45, 0.88)",

                border:
                    "1px solid rgba(255,255,255,0.08)",

                borderRadius:
                    14,

                padding:
                    "16px 12px",

                boxShadow:
                    P.shadowCardRaised,

                marginBottom:
                    16
            }}
        >
            <div
                style={{
                    fontSize:
                        18,

                    fontWeight:
                        700,

                    color:
                        "#ffffff",

                    marginBottom:
                        10,

                    fontFamily:
                        "'DM Sans', sans-serif"
                }}
            >
                Faults
            </div>

            {faults.length === 0 ? (
                <div
                    style={{
                        display:
                            "flex",

                        alignItems:
                            "center",

                        justifyContent:
                            "space-between",

                        gap:
                            16,

                        padding:
                            "12px 10px 5px",

                        color:
                            "#ffffff",

                        fontSize:
                            15,

                        fontFamily:
                            "'Inter', sans-serif"
                    }}
                >
                    <span>
                        No Faults
                    </span>

                    <span
                        style={{
                            color:
                                P.green,

                            fontWeight:
                                700
                        }}
                    >
                        -
                    </span>
                </div>
            ) : (
                <div>
                    {faults.map(
                        (
                            fault,
                            index
                        ) => (
                            <div
                                key={
                                    fault.key
                                }
                                style={{
                                    display:
                                        "flex",

                                    alignItems:
                                        "center",

                                    justifyContent:
                                        "space-between",

                                    gap:
                                        14,

                                    padding:
                                        "11px 10px",

                                    borderBottom:
                                        index <
                                        faults.length - 1
                                            ? "1px solid rgba(255,255,255,0.08)"
                                            : "none"
                                }}
                            >
                                <span
                                    style={{
                                        fontSize:
                                            14,

                                        color:
                                            "#ffffff",

                                        fontFamily:
                                            "'Inter', sans-serif",

                                        lineHeight:
                                            1.3
                                    }}
                                >
                                    {
                                        fault.title
                                    }
                                </span>

                                <span
                                    style={{
                                        fontSize:
                                            11,

                                        fontWeight:
                                            800,

                                        color:
                                            P.red,

                                        background:
                                            P.surfaceRed,

                                        border:
                                            `1px solid ${P.red}`,

                                        borderRadius:
                                            20,

                                        padding:
                                            "4px 8px",

                                        whiteSpace:
                                            "nowrap"
                                    }}
                                >
                                    ACTIVE
                                </span>
                            </div>
                        )
                    )}
                </div>
            )}
        </div>
    );
}