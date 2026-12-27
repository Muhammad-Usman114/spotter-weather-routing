import React from "react";
import ReactDOM from "react-dom/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import App from "./App.jsx";

export const TEAL_DARK = "#06303a";
export const TEAL = "#0a5a6e";
export const TEAL_BRIGHT = "#0e7d96";

const theme = createTheme({
  palette: {
    primary: { main: TEAL, dark: TEAL_DARK, light: TEAL_BRIGHT },
    secondary: { main: "#22a447" },
    background: { default: "#f4f7f8", paper: "#ffffff" },
    text: { primary: "#12262d", secondary: "#5b7078" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "Inter, Roboto, Helvetica, Arial, sans-serif",
    h5: { fontWeight: 700, letterSpacing: "-0.01em" },
    h6: { fontWeight: 700 },
    subtitle2: { fontWeight: 700 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
        elevation1: { boxShadow: "0 1px 3px rgba(6,48,58,.08), 0 4px 14px rgba(6,48,58,.05)" },
      },
    },
    MuiButton: {
      styleOverrides: { root: { borderRadius: 9, boxShadow: "none" } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 9, backgroundColor: "#fff" },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
