/** All of the app's wording, ready for translation. */
export const strings = {
  brand: {
    name: "Reshit",
    tagline: "Start the work that matters.",
  },
  common: {
    back: "Back",
    cancel: "Cancel",
    tryAgain: "Try again",
    notSaved: "That didn't save. Please try again.",
  },
  database: {
    failed: "Reshit couldn't open your saved data.",
  },
  tabs: {
    now: "Now",
    reflection: "Reflection",
    settings: "Settings",
  },
  welcome: {
    title: "Start the work that matters.",
    subtitle: "A gentle rescue for the moment you are avoiding a task.",
    start: "Get started as guest",
    noSignUp: "No sign-up required.",
  },
  now: {
    welcomeBack: "Welcome back.\nNo backlog to clear.",
    continue: "Continue where you left off.",
    yourTask: "Your task",
    lastAction: "Last action",
    nothingYet: "Nothing yet.",
    start: "Start now",
    chooseAnother: "Choose another",
    reflection: "Go to Reflection",
    emptyTitle: "What have you been putting off?",
    emptyBody: "Add one thing. We'll find a small first step.",
    add: "Add a responsibility",
  },
  responsibility: {
    title: "Responsibility",
    taskTitle: "Task title",
    limit: "Up to 160 characters.",
    category: "Category",
    optional: "(optional)",
    none: "Choose one",
    save: "Save",
    replaceTitle: "Choose another task?",
    replaceBody: (title: string) =>
      `This puts away "${title}". Any step you started on it is kept as put off for now.`,
    replaceConfirm: "Put it away and save",
    replaceCancel: "Keep it",
    errors: {
      title_blank: "Type a title first.",
      title_too_long: "Shorten the title to 160 characters.",
      category_too_long: "Choose a shorter category.",
      current_duty_exists: "You already have a task. Finish or change it first.",
      duty_changed: "Your task changed. Please go back and try again.",
    },
  },
  barrier: {
    title: "What is in the way?",
    subtitle: "It's okay to notice what's getting in the way.",
    skip: "Skip",
    names: {
      unclear: "Unclear",
      too_large: "Too big",
      unpleasant: "Unpleasant",
      fear: "Fear",
      distracted: "Distracted",
      missing_resource: "Missing something",
      need_rest: "Need rest",
      other: "Other",
    },
    /** How each name is drawn on its tile. Two lines here, as in the design. */
    tileLines: {
      missing_resource: "Missing\nsomething",
    } as Partial<Record<string, string>>,
  },
  rest: {
    title: "Rest is part of it.",
    subtitle: "Pausing on purpose is a real choice.",
    suggestions: {
      pause: "Take a proper break. Your task will be here when you come back.",
      reduce_to_essential:
        "If you'd rather keep going, keep only the most essential part.",
    },
    rest: "Rest for now",
  },
  blocked: {
    title: "What do you need before you can begin?",
    subtitle: "Naming it is a useful step.",
    need: "What you need",
    limit: "Up to 240 characters.",
    suggestions: {
      request_resource: "If you can, ask for it now. A short message is enough.",
      mark_blocked: "It's fine to park this until you have it.",
    },
    save: "Save as blocked",
    errors: {
      need_blank: "Type what you need first.",
      need_too_long: "Shorten this to 240 characters.",
    },
  },
  suggestion: {
    usual: "Show the usual idea",
  },
  categories: ["Work", "Study", "Home", "Health", "Money", "Other"],
  reflection: {
    title: "Your last\n7 days",
    body: "A quick look at your progress and support.",
    starts: (n: number) => (n === 1 ? "confirmed start" : "confirmed starts"),
    finished: (n: number) => (n === 1 ? "finished step" : "finished steps"),
    unprompted: (n: number) =>
      n === 1 ? "start without a reminder" : "starts without a reminder",
    chart: (days: string) => `Confirmed starts each day. ${days}`,
    support: "Ready for fewer reminders?",
    review: "Review support",
  },
  settings: {
    notifications: "Notifications",
    quietHours: "Quiet hours",
    off: "Off",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
    textSize: "Text size",
    privacy: "Privacy",
    export: "Export data",
    delete: "Delete all data",
    purchases: "Purchases",
  },
} as const;
