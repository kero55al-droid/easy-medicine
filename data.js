/* Easy Medicine — video library data.
   To add a video: drop the mp4 in the video/ folder and add one entry below. */
window.EM = {
  branches: [
    { id: "hep", name: "Hepatology" },
    { id: "neph", name: "Nephrology" },
    { id: "neuro", name: "Neurology" },
    { id: "git", name: "GIT" }
  ],
  videos: [
    {
      id: "cirrhosis",
      b: "hep",
      title: "Liver Cirrhosis",
      sub: "Explained simply",
      dur: "6:30",
      src: "video/cirrhosis-summary.mp4"
    },
    {
      id: "nephrology",
      b: "neph",
      title: "Nephrology",
      sub: "Explained simply",
      dur: "5:15",
      src: "video/nephrology-summary.mp4"
    },
    {
      id: "headache",
      b: "neuro",
      title: "Headache",
      sub: "Explained simply",
      dur: "6:31",
      src: "video/headache-summary.mp4"
    },
    {
      id: "neuropathy",
      b: "neuro",
      title: "Peripheral Neuropathy",
      sub: "Explained simply",
      dur: "6:21",
      src: "video/peripheral-neuropathy-summary.mp4"
    },
    {
      id: "muscle",
      b: "neuro",
      title: "Muscle Disorders",
      sub: "Explained simply",
      dur: "6:24",
      src: "video/muscle-disorders-summary.mp4"
    },
    {
      id: "myelin",
      b: "neuro",
      title: "Introduction to Myelin Disorders",
      sub: "Explained simply",
      dur: "6:13",
      src: "video/myelin-disorders-summary.mp4"
    },
    {
      id: "cnsinfection",
      b: "neuro",
      title: "CNS Infection",
      sub: "Explained simply",
      dur: "5:50",
      src: "video/cns-infection-summary.mp4"
    },
    {
      id: "stroke",
      b: "neuro",
      title: "Stroke",
      sub: "Explained simply",
      dur: "7:35",
      src: "video/stroke-summary.mp4"
    },
    {
      id: "gitvideo",
      b: "git",
      title: "GIT",
      sub: "Explained simply",
      dur: "6:09",
      src: "video/git-summary.mp4"
    }
  ]
};
