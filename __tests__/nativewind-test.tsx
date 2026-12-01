import { render, screen } from "@testing-library/react-native";
import { Text, View } from "react-native";

test("components with NativeWind classes render", async () => {
  await render(
    <View className="flex-1 bg-white">
      <Text className="text-xl">Hello</Text>
    </View>,
  );

  expect(screen.getByText("Hello")).toBeOnTheScreen();
});
