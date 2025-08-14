import fs from "fs";
import path from "path";

async function exportABIs() {
  // Define the source and destination directories
  const artifactsDir = path.join(__dirname, "..", "artifacts", "contracts");
  const abisDir = path.join(__dirname, "abis");
  
  console.log(`Exporting ABIs from ${artifactsDir} to ${abisDir}`);
  
  // Get all contract directories
  const contractDirs = fs.readdirSync(artifactsDir);
  
  for (const contractDir of contractDirs) {
    // Skip interfaces directory for now
    if (contractDir === "interfaces") {
      continue;
    }
    
    const contractPath = path.join(artifactsDir, contractDir);
    
    // Check if it's a directory
    if (fs.statSync(contractPath).isDirectory()) {
      // Get all JSON files in the directory (excluding .dbg.json files)
      const jsonFiles = fs.readdirSync(contractPath).filter(file => 
        file.endsWith(".json") && !file.endsWith(".dbg.json")
      );
      
      for (const jsonFile of jsonFiles) {
        try {
          // Read the artifact file
          const artifactPath = path.join(contractPath, jsonFile);
          const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
          
          // Extract the ABI
          const abi = artifact.abi;
          
          // Create the output file name (same as contract name but with .json extension)
          const outputFileName = jsonFile; // This will be like "MockERC20.json"
          const outputPath = path.join(abisDir, outputFileName);
          
          // Write the ABI to the output file
          fs.writeFileSync(outputPath, JSON.stringify(abi, null, 2));
          
          console.log(`Exported ABI for ${jsonFile} to ${outputPath}`);
        } catch (error) {
          console.error(`Error processing ${jsonFile}:`, error);
        }
      }
    }
  }
  
  console.log("ABI export completed!");
}

exportABIs().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});