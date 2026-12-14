import { createButton } from "@gluestack-ui/core/button/creator";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from "react-native";

const GluestackButton = createButton({
  Root: Pressable,
  Text,
  Group: View,
  Spinner: ActivityIndicator,
  Icon: View,
});

export const Button = GluestackButton;
export const ButtonText = GluestackButton.Text;
