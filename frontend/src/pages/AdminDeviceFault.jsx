// =====================================================
// ADMIN DEVICE PARAMETERS + FAULTS
//
// Shows the same cards as the user app's Fault page, so both
// always show the same values for a device.
// =====================================================

import { useAdminDevice } from "../context/AdminDeviceContext";
import AdminDeviceFooter from "../components/AdminDeviceFooter";
import DeviceInfo from "../components/DeviceInfo";
import PageBackground from "../components/PageBackground";
import VD5FaultContent from "../components/VD5Fault";
import VD7FaultContent from "../components/VD7Fault";

export default function AdminDeviceFault() {
  const { data, lastUpdated, selectedDevice, energy, cuf } = useAdminDevice();

  // Until data arrives the type is not known; the VD5 cards show "--"
  const FaultContent =
    data?.deviceType === 7 ? VD7FaultContent : VD5FaultContent;

  return (
    <PageBackground>
      <div
        style={{
          minHeight: "100vh",
          paddingBottom: "90px",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 520,
            margin: "0 auto",
            boxSizing: "border-box",
            paddingTop: 0,
          }}
        >
          <DeviceInfo
            data={data}
            lastUpdated={lastUpdated}
            devices={selectedDevice ? [selectedDevice] : []}
            selectedDeviceId={selectedDevice?.id}
            stickyTop={0}
          />

          <FaultContent
            data={data}
            lastUpdated={lastUpdated}
            energy={energy}
            cuf={cuf}
          />
        </div>

        <AdminDeviceFooter />
      </div>
    </PageBackground>
  );
}
