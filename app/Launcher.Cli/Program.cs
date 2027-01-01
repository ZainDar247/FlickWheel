using System.Text;
using Launcher.Cli;

// no BOM, and UTF-8 so labels with accents or emoji print correctly
Console.OutputEncoding = new UTF8Encoding(false);
Console.InputEncoding = new UTF8Encoding(false);
return new CliApp(Console.Out, Console.Error, Console.In).Run(args);
