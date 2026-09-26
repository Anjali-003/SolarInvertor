import { useParams } from "react-router-dom";
import Footer from "./Footer";

export default function AdminDeviceFooter() {
  const { id: paramId } = useParams();
  let storedDevice;
  try {
    storedDevice = JSON.parse(
      localStorage.getItem("selectedAdminDevice") || "null",
    );
  } catch {
    storedDevice = null;
  }
  const id = paramId || storedDevice?.id;

  return (
    <Footer
      paths={{
        plant: "/admin/devices/dashboard",
        parameters: `/admin/device/${id}/fault`,
        reports: `/admin/device/${id}/details`,
      }}
    />
  );
}
