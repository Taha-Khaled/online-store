namespace Store.Domain.Entities;

public class ProductImage
{
    public ProductImage(int productId, int? colorId, string url, int displayOrder, bool isMain)
    {
        ProductId = productId;
        ColorId = colorId;
        Url = url;
        DisplayOrder = displayOrder;
        IsMain = isMain;
    }

    public int Id { get; private set; }
    public int ProductId { get; private set; }
    public int? ColorId { get; private set; }
    public string Url { get; private set; }
    public int DisplayOrder { get; private set; }
    public bool IsMain { get; private set; }

    public Product Product { get; private set; } = null!;
    public Color? Color { get; private set; }

    /// <summary>Makes this the main image of its group (product + color). The caller clears the previous main.</summary>
    public void MarkMain() => IsMain = true;

    public void ClearMain() => IsMain = false;

    /// <summary>Position within its group, 1 to <see cref="StoreLimits.MaxImageDisplayOrder"/>.</summary>
    public void SetDisplayOrder(int displayOrder)
    {
        if (displayOrder is < 1 or > StoreLimits.MaxImageDisplayOrder)
        {
            throw new DomainException($"Display order must be between 1 and {StoreLimits.MaxImageDisplayOrder}.");
        }

        DisplayOrder = displayOrder;
    }
}
