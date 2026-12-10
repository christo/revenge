import {FileLike} from "@common/FileLike.ts";
import {FileBlob} from "@common/machine/FileBlob.ts";
import {Mos6502} from "@common/machine/mos6502.ts";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import React, {useEffect, useState} from 'react';
import {neonYellow} from "../neonColourScheme.ts";
import {FileDetail} from "./FileDetail.tsx";

interface FileContents {
  fb: FileBlob,
  loading: boolean,
  /** Increments with each loaded file so per-file view state, such as the selected tab, starts fresh. */
  loadCount: number
}

export function CurrentFileSummary({file}: { file: File | FileLike }) {
  const [rendered, setRendered] = useState<FileContents>({fb: FileBlob.NULL_FILE_BLOB, loading: true, loadCount: 0});

  useEffect(() => {
    FileBlob.fromFile(file, Mos6502.ENDIANNESS).then(fb => setRendered(prev => ({fb: fb, loading: false, loadCount: prev.loadCount + 1})));
  }, [file]);

  return <Box sx={{p: 1, m: 2}}>
    <Typography sx={{display: "inline", pr: 1, fontWeight: "bold", fontSize: "200%", lineHeight: 1.8, color: neonYellow}}>
      {file.name}
    </Typography>
    <Typography sx={{display: "inline", pr: 1, fontFamily: '"Martian Mono", monospace', opacity: 0.6}}>
      {file.size} bytes
    </Typography>
    <Box className="contents">
      {!rendered.loading ? <FileDetail key={rendered.loadCount} fb={rendered.fb}/> : <CircularProgress color="secondary" sx={{p: 5}}/>}
    </Box>
  </Box>;
}