import { type ReactNode } from "react";

type Props = {
  isDark: boolean;
  cardStyle: object;
  children: ReactNode;
  footer?: ReactNode;
};

// Phone version: the wide website layout is not used on the app, so this shows nothing
export default function AuthWide(_props: Props) {
  return null;
}
