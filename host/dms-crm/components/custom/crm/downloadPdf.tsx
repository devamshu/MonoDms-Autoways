import { useState } from "react";
import { TouchableOpacity } from "react-native";
import { Download } from "lucide-react-native";
import { Spinner, useTheme } from "tamagui";
import { downloadAndShareFile } from "../../../../../app/utils/downloadFile";
import { toast } from "../toast";

/** Document numbers contain "/", which is not valid in a file name. */
export const pdfName = (prefix: string, id: unknown) =>
  `${prefix}_${String(id).replace(/[^\w.-]+/g, "-")}.pdf`;

export async function downloadPdf(path: string, filename: string) {
  const result = await downloadAndShareFile(path, filename);
  if (!result.success) toast.error(result.message ?? "Download failed");
}

export function DownloadIcon({
  path,
  filename,
  disabled = false,
}: {
  path: string;
  filename: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);

  if (busy) return <Spinner size="small" color="$primary" />;
  return (
    <TouchableOpacity
      hitSlop={10}
      accessibilityLabel="Download PDF"
      disabled={disabled}
      onPress={async () => {
        setBusy(true);
        await downloadPdf(path, filename);
        setBusy(false);
      }}
    >
      <Download
        size={18}
        color={disabled ? theme.disabled?.val : theme.primary?.val}
      />
    </TouchableOpacity>
  );
}
